import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as listTrips, POST as createTrip } from "@/app/api/trips/route";
import { PATCH as updateStatus } from "@/app/api/trips/[id]/status/route";
import type { Trip } from "@/lib/trips/types";
import {
  ADMIN,
  VIEWER,
  apiRequest,
  resetDatabase,
  routeContext,
  sessionCookie,
} from "./support/helpers";

const newTrip = {
  date: "2026-12-28",
  route: "Route B",
  driverName: "Pell Ashgrove",
  passengers: 19,
  revenue: "570.00",
  operatingCost: "360.25",
};

let adminCookie: string;
let viewerCookie: string;

beforeAll(async () => {
  await resetDatabase();
  adminCookie = await sessionCookie(ADMIN);
  viewerCookie = await sessionCookie(VIEWER);
});

beforeEach(resetDatabase);

async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function firstTrip(status?: string): Promise<Trip> {
  const query = status ? `?status=${status}` : "";
  const response = await listTrips(apiRequest(`/api/trips${query}`, { cookie: adminCookie }));
  return (await json<{ trips: Trip[] }>(response)).trips[0];
}

describe("GET /api/trips", () => {
  it("returns 401 without a session", async () => {
    const response = await listTrips(apiRequest("/api/trips"));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." },
    });
  });

  it("lists all seeded trips for a viewer, newest first", async () => {
    const response = await listTrips(apiRequest("/api/trips", { cookie: viewerCookie }));
    expect(response.status).toBe(200);
    const { trips } = await json<{ trips: Trip[] }>(response);
    expect(trips).toHaveLength(15);
    expect(trips[0]).toMatchObject({ code: "TRP-0015", date: "2026-12-23", status: "scheduled" });
    expect(trips.at(-1)).toMatchObject({ code: "TRP-0001", revenue: "1020.00", operatingCost: "410.00" });
  });

  it.each([
    ["completed", 9],
    ["scheduled", 3],
    ["cancelled", 3],
  ])("filters by status=%s", async (status, count) => {
    const response = await listTrips(apiRequest(`/api/trips?status=${status}`, { cookie: viewerCookie }));
    const { trips } = await json<{ trips: Trip[] }>(response);
    expect(trips).toHaveLength(count);
    expect(trips.every((trip) => trip.status === status)).toBe(true);
  });

  it("rejects an unknown status filter", async () => {
    const response = await listTrips(apiRequest("/api/trips?status=delayed", { cookie: viewerCookie }));
    expect(response.status).toBe(400);
    const body = await json<{ error: { code: string; details: Record<string, string[]> } }>(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details.status).toBeDefined();
  });
});

describe("POST /api/trips", () => {
  it("returns 401 without a session", async () => {
    const response = await createTrip(apiRequest("/api/trips", { method: "POST", body: newTrip }));
    expect(response.status).toBe(401);
  });

  it("returns 403 for a viewer and saves nothing", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", { method: "POST", body: newTrip, cookie: viewerCookie }),
    );
    expect(response.status).toBe(403);
    expect((await json<{ error: { code: string } }>(response)).error.code).toBe("FORBIDDEN");
    const list = await listTrips(apiRequest("/api/trips", { cookie: adminCookie }));
    expect((await json<{ trips: Trip[] }>(list)).trips).toHaveLength(15);
  });

  it("creates a trip for an admin and persists it", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", { method: "POST", body: newTrip, cookie: adminCookie }),
    );
    expect(response.status).toBe(201);
    const { trip } = await json<{ trip: Trip }>(response);
    expect(trip).toMatchObject({ ...newTrip, code: "TRP-0016", status: "scheduled" });
    expect(trip.id).toMatch(/^[0-9a-f-]{36}$/);

    const list = await listTrips(apiRequest("/api/trips", { cookie: viewerCookie }));
    expect((await json<{ trips: Trip[] }>(list)).trips[0].id).toBe(trip.id);
  });

  it("returns 400 with field details for invalid input", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: { ...newTrip, revenue: -10, status: "lost", extra: true },
      }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Some fields are invalid.",
        details: {
          revenue: ["Revenue cannot be negative."],
          status: ["Status must be one of: scheduled, completed, cancelled."],
          extra: ["Unknown field."],
        },
      },
    });
  });

  it("returns 400 for a body that is not JSON", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", { method: "POST", cookie: adminCookie, rawBody: "{not json" }),
    );
    expect(response.status).toBe(400);
    expect((await json<{ error: { code: string } }>(response)).error.code).toBe("INVALID_JSON");
  });
});

describe("PATCH /api/trips/:id/status", () => {
  it("returns 401 without a session", async () => {
    const trip = await firstTrip("scheduled");
    const response = await updateStatus(
      apiRequest(`/api/trips/${trip.id}/status`, { method: "PATCH", body: { status: "completed" } }),
      routeContext({ id: trip.id }),
    );
    expect(response.status).toBe(401);
  });

  it("returns 403 for a viewer and leaves the status unchanged", async () => {
    const trip = await firstTrip("scheduled");
    const response = await updateStatus(
      apiRequest(`/api/trips/${trip.id}/status`, {
        method: "PATCH",
        cookie: viewerCookie,
        body: { status: "completed" },
      }),
      routeContext({ id: trip.id }),
    );
    expect(response.status).toBe(403);
    expect((await firstTrip("scheduled")).id).toBe(trip.id);
  });

  it("updates the status for an admin", async () => {
    const trip = await firstTrip("scheduled");
    const response = await updateStatus(
      apiRequest(`/api/trips/${trip.id}/status`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { status: "completed" },
      }),
      routeContext({ id: trip.id }),
    );
    expect(response.status).toBe(200);
    expect((await json<{ trip: Trip }>(response)).trip).toMatchObject({ id: trip.id, status: "completed" });
    expect((await firstTrip("completed")).id).toBe(trip.id);
  });

  it("rejects a status outside the allowed values", async () => {
    const trip = await firstTrip();
    const response = await updateStatus(
      apiRequest(`/api/trips/${trip.id}/status`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { status: "in_progress" },
      }),
      routeContext({ id: trip.id }),
    );
    expect(response.status).toBe(400);
  });

  it.each(["00000000-0000-4000-8000-000000000000", "not-a-uuid"])(
    "returns 404 for unknown id %s",
    async (id) => {
      const response = await updateStatus(
        apiRequest(`/api/trips/${id}/status`, {
          method: "PATCH",
          cookie: adminCookie,
          body: { status: "completed" },
        }),
        routeContext({ id }),
      );
      expect(response.status).toBe(404);
    },
  );
});
