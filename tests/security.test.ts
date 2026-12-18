import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { GET as listTrips, POST as createTrip } from "@/app/api/trips/route";
import { PATCH as updateStatus } from "@/app/api/trips/[id]/status/route";
import { MAX_JSON_BYTES } from "@/lib/api/request";
import { assertUsableSecret } from "@/lib/auth/base-url";
import { LOGIN_MAX_ATTEMPTS } from "@/lib/auth/login-throttle";
import { connectionOptions } from "@/lib/db/connection";
import type { Trip } from "@/lib/trips/types";
import {
  ADMIN,
  VIEWER,
  apiRequest,
  authRequest,
  resetDatabase,
  routeContext,
  sessionCookie,
  signIn,
} from "./support/helpers";

// Regression tests for the attacks in the README (Technical summary → Security testing).

const newTrip = {
  date: "2026-12-28",
  route: "Route B",
  driverName: "Pell Ashgrove",
  passengers: 19,
  revenue: "570.00",
  operatingCost: "360.25",
};

const json = async <T>(response: Response) => (await response.json()) as T;

let adminCookie: string;
let viewerCookie: string;
let viewerId: string;
let tripId: string;

beforeAll(async () => {
  await resetDatabase();
  adminCookie = await sessionCookie(ADMIN);
  viewerCookie = await sessionCookie(VIEWER);
  const session = await authGet(authRequest("/get-session", { method: "GET", cookie: viewerCookie }));
  viewerId = (await json<{ user: { id: string } }>(session)).user.id;
  const list = await listTrips(apiRequest("/api/trips", { cookie: adminCookie }));
  tripId = (await json<{ trips: Trip[] }>(list)).trips[0].id;
});

describe("Better Auth admin endpoints are closed to every role", () => {
  const attempts = [
    { path: "/admin/list-users", method: "GET" },
    { path: "/admin/set-role", body: () => ({ userId: viewerId, role: "admin" }) },
    { path: "/admin/create-user", body: () => ({ email: "x@evil.test", password: "Password123!", name: "X", role: "admin" }) },
    { path: "/admin/impersonate-user", body: () => ({ userId: viewerId }) },
    { path: "/admin/set-user-password", body: () => ({ userId: viewerId, newPassword: "Hacked-12345" }) },
    { path: "/admin/ban-user", body: () => ({ userId: viewerId }) },
    { path: "/admin/remove-user", body: () => ({ userId: viewerId }) },
    { path: "/admin/revoke-user-sessions", body: () => ({ userId: viewerId }) },
  ];

  for (const role of ["admin", "viewer"] as const) {
    for (const attempt of attempts) {
      it(`${role} cannot call ${attempt.path}`, async () => {
        const cookie = role === "admin" ? adminCookie : viewerCookie;
        const handler = attempt.method === "GET" ? authGet : authPost;
        const response = await handler(
          authRequest(attempt.path, { method: attempt.method, cookie, body: attempt.body?.() }),
        );
        expect(response.status).toBe(403);
      });
    }
  }

  it("leaves the viewer a viewer with a working session", async () => {
    const response = await authGet(authRequest("/get-session", { method: "GET", cookie: viewerCookie }));
    expect((await json<{ user: { role: string } }>(response)).user.role).toBe("viewer");
  });

  it("rejects a viewer setting their own role through update-user", async () => {
    const response = await authPost(authRequest("/update-user", { cookie: viewerCookie, body: { role: "admin" } }));
    expect(response.status).toBe(400);
  });
});

describe("cross-site request forgery", () => {
  it("rejects a create from another origin", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", { method: "POST", cookie: adminCookie, body: newTrip, headers: { origin: "https://evil.example" } }),
    );
    expect(response.status).toBe(403);
    expect((await json<{ error: { code: string } }>(response)).error.code).toBe("INVALID_ORIGIN");
  });

  it("rejects a status change from another origin", async () => {
    const response = await updateStatus(
      apiRequest(`/api/trips/${tripId}/status`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { status: "cancelled" },
        headers: { origin: "https://evil.example" },
      }),
      routeContext({ id: tripId }),
    );
    expect(response.status).toBe(403);
  });

  it("rejects a same-site but cross-origin request (Sec-Fetch-Site)", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: newTrip,
        headers: { "sec-fetch-site": "same-site" },
      }),
    );
    expect(response.status).toBe(403);
  });

  it("rejects a form-style text/plain body, which needs no CORS preflight", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: newTrip,
        headers: { "content-type": "text/plain" },
      }),
    );
    expect(response.status).toBe(415);
  });

  it("still accepts a same-origin request", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: newTrip,
        headers: { "sec-fetch-site": "same-origin" },
      }),
    );
    expect(response.status).toBe(201);
  });
});

describe("hostile input", () => {
  for (const key of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
    it(`returns 400, not 500, for the query key "${key}"`, async () => {
      const response = await listTrips(apiRequest(`/api/trips?${key}=1`, { cookie: viewerCookie }));
      expect(response.status).toBe(400);
      const body = await json<{ error: { details: Record<string, string[]> } }>(response);
      expect(Object.getOwnPropertyDescriptor(body.error.details, key)?.value).toEqual(["Unknown field."]);
    });
  }

  it("returns 400 for a __proto__ key in a JSON body and pollutes nothing", async () => {
    const response = await updateStatus(
      apiRequest(`/api/trips/${tripId}/status`, {
        method: "PATCH",
        cookie: adminCookie,
        rawBody: '{"status":"completed","__proto__":{"polluted":true}}',
      }),
      routeContext({ id: tripId }),
    );
    expect(response.status).toBe(400);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it(`returns 413 for a body over ${MAX_JSON_BYTES} bytes`, async () => {
    const response = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: { ...newTrip, route: "x".repeat(MAX_JSON_BYTES) },
      }),
    );
    expect(response.status).toBe(413);
  });

  it("stores markup as plain text (React escapes it on render)", async () => {
    const payload = `<img src=x onerror=alert(1)>`;
    const response = await createTrip(
      apiRequest("/api/trips", { method: "POST", cookie: adminCookie, body: { ...newTrip, route: payload } }),
    );
    expect(response.status).toBe(201);
    expect((await json<{ trip: Trip }>(response)).trip.route).toBe(payload);
  });
});

describe("per-account sign-in throttle", () => {
  beforeEach(resetDatabase);

  it(`locks an account after ${LOGIN_MAX_ATTEMPTS} attempts, even with the right password`, async () => {
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i++) {
      expect((await signIn({ email: ADMIN.email, password: `guess-${i}` })).status).toBe(401);
    }
    expect((await signIn(ADMIN)).status).toBe(429);
  });

  it("counts the email case-insensitively", async () => {
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i++) {
      await signIn({ email: i % 2 ? ADMIN.email.toUpperCase() : ADMIN.email, password: `guess-${i}` });
    }
    expect((await signIn(ADMIN)).status).toBe(429);
  });

  it("does not lock other accounts", async () => {
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS + 1; i++) {
      await signIn({ email: ADMIN.email, password: `guess-${i}` });
    }
    expect((await signIn(VIEWER)).status).toBe(200);
  });

  it("resets the count after a successful sign-in", async () => {
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS - 1; i++) {
      await signIn({ email: ADMIN.email, password: `guess-${i}` });
    }
    expect((await signIn(ADMIN)).status).toBe(200);
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS - 1; i++) {
      await signIn({ email: ADMIN.email, password: `guess-${i}` });
    }
    expect((await signIn(ADMIN)).status).toBe(200);
  });
});

describe("configuration guards", () => {
  it("refuses a missing, short or example secret in production", () => {
    for (const secret of [undefined, "", "short", "replace-with-32-plus-random-bytes"]) {
      expect(() => assertUsableSecret(secret, "production")).toThrow(/BETTER_AUTH_SECRET/);
    }
    expect(() => assertUsableSecret("k3Jx9q2LmVt8RzY4wP0aN6bC1dE5fG7hI", "production")).not.toThrow();
    expect(() => assertUsableSecret(undefined, "development")).not.toThrow();
  });

  it("uses TLS for remote databases and not for local ones", () => {
    expect(connectionOptions("postgres://u:p@db.example.supabase.co:5432/postgres").ssl).toBe("require");
    expect(connectionOptions("postgres://u:p@localhost:54329/dpv").ssl).toBeUndefined();
    expect(connectionOptions("postgres://u:p@db.example.com:5432/x?sslmode=verify-full").ssl).toBeUndefined();
  });
});
