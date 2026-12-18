import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as listTrips, POST as createTrip } from "@/app/api/trips/route";
import { DELETE as deleteTrip, GET as getTrip, PATCH as editTrip } from "@/app/api/trips/[id]/route";
import { PATCH as updateStatus } from "@/app/api/trips/[id]/status/route";
import { GET as getHistory } from "@/app/api/trips/[id]/history/route";
import { GET as exportTrips } from "@/app/api/trips/export/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import type { DashboardData } from "@/lib/dashboard/service";
import type { Pagination, Trip, TripStatusChange } from "@/lib/trips/types";
import { ADMIN, VIEWER, apiRequest, resetDatabase, routeContext, sessionCookie } from "./support/helpers";

let adminCookie: string;
let viewerCookie: string;
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });

beforeAll(async () => {
  await resetDatabase();
  adminCookie = await sessionCookie(ADMIN);
  viewerCookie = await sessionCookie(VIEWER);
});
beforeEach(resetDatabase);
afterAll(() => sql.end());

const ctx = (id: string) => routeContext({ id });

async function list(query = "", cookie = adminCookie) {
  const response = await listTrips(apiRequest(`/api/trips${query}`, { cookie }));
  return { status: response.status, body: (await response.json()) as { trips: Trip[]; pagination: Pagination } };
}

async function tripByCode(code: string): Promise<Trip> {
  const { body } = await list("?pageSize=100");
  const trip = body.trips.find((t) => t.code === code);
  if (!trip) throw new Error(`No trip ${code}`);
  return trip;
}

function setStatus(id: string, status: string, cookie = adminCookie) {
  return updateStatus(apiRequest(`/api/trips/${id}/status`, { method: "PATCH", cookie, body: { status } }), ctx(id));
}

async function history(id: string, cookie = adminCookie) {
  const response = await getHistory(apiRequest(`/api/trips/${id}/history`, { cookie }), ctx(id));
  return { status: response.status, body: (await response.json()) as { history: TripStatusChange[] } };
}

// Seed: TRP-0013..0015 scheduled, TRP-0004/0008/0012 cancelled, the rest completed.
describe("status history", () => {
  it("backfills one creation row per seeded trip", async () => {
    const [{ count }] = await sql`select count(*)::int as count from trip_status_history where from_status is null`;
    expect(count).toBe(15);
  });

  it("records who changed what, and when, in order", async () => {
    const trip = await tripByCode("TRP-0013");
    expect((await setStatus(trip.id, "cancelled")).status).toBe(200);
    expect((await setStatus(trip.id, "scheduled")).status).toBe(200);
    expect((await setStatus(trip.id, "completed")).status).toBe(200);

    const { status, body } = await history(trip.id, viewerCookie);
    expect(status).toBe(200);
    expect(body.history.map((h) => [h.fromStatus, h.toStatus])).toEqual([
      [null, "scheduled"],
      ["scheduled", "cancelled"],
      ["cancelled", "scheduled"],
      ["scheduled", "completed"],
    ]);
    for (const row of body.history.slice(1)) {
      expect(row.changedBy).toEqual({ name: "Demo Admin", email: ADMIN.email });
      expect(Date.now() - Date.parse(row.changedAt)).toBeLessThan(60_000);
    }
  });

  it("starts a new trip's history at creation", async () => {
    const response = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: { date: "2026-12-30", route: "Route D", driverName: "Quin Marlow", passengers: 4, revenue: "40.00", operatingCost: "20.00" },
      }),
    );
    const { trip } = (await response.json()) as { trip: Trip };
    const { body } = await history(trip.id);
    expect(body.history).toHaveLength(1);
    expect(body.history[0]).toMatchObject({ fromStatus: null, toStatus: "scheduled", changedBy: { email: ADMIN.email } });
  });

  it("needs a session and a real trip", async () => {
    const trip = await tripByCode("TRP-0001");
    expect((await getHistory(apiRequest(`/api/trips/${trip.id}/history`), ctx(trip.id))).status).toBe(401);
    expect((await history("00000000-0000-4000-8000-000000000000")).status).toBe(404);
    expect((await history("not-a-uuid")).status).toBe(404);
  });
});

describe("status transition rules", () => {
  it.each([
    ["TRP-0001", "scheduled", "A completed trip's status is final."],
    ["TRP-0001", "cancelled", "A completed trip's status is final."],
    ["TRP-0004", "completed", "A cancelled trip can only change to: Scheduled."],
    ["TRP-0013", "scheduled", "A scheduled trip can only change to: Completed, Cancelled."],
  ])("rejects %s → %s with 409", async (code, to, message) => {
    const trip = await tripByCode(code);
    const response = await setStatus(trip.id, to);
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error).toMatchObject({ code: "INVALID_TRANSITION", message });
    expect(body.error.details.status[0]).toContain(`Cannot change from ${trip.status} to ${to}`);
    expect((await history(trip.id)).body.history).toHaveLength(1);
  });

  it("lets exactly one of two concurrent changes win", async () => {
    const trip = await tripByCode("TRP-0014");
    const results = await Promise.all([setStatus(trip.id, "completed"), setStatus(trip.id, "cancelled")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await history(trip.id)).body.history).toHaveLength(2);
  });

  it("is enforced by the database too", async () => {
    await expect(sql`update trips set status = 'scheduled' where code = 'TRP-0001'`).rejects.toThrow(
      /completed.*scheduled|not allowed/i,
    );
    await expect(sql`update trips set status = 'cancelled' where code = 'TRP-0013'`).resolves.toBeDefined();
  });
});

describe("PATCH /api/trips/:id", () => {
  const edit = (id: string, body: unknown, cookie = adminCookie, headers?: Record<string, string>) =>
    editTrip(apiRequest(`/api/trips/${id}`, { method: "PATCH", cookie, body, headers }), ctx(id));

  it("lets an admin change some fields and keeps the rest", async () => {
    const trip = await tripByCode("TRP-0013");
    const response = await edit(trip.id, { driverName: "  Rhea Vantage ", revenue: "950.5" });
    expect(response.status).toBe(200);
    const { trip: updated } = (await response.json()) as { trip: Trip };
    expect(updated).toMatchObject({ ...trip, driverName: "Rhea Vantage", revenue: "950.50", updatedAt: updated.updatedAt });
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(trip.updatedAt));
  });

  it("refuses viewers, other origins and signed-out users", async () => {
    const trip = await tripByCode("TRP-0013");
    expect((await edit(trip.id, { passengers: 1 }, viewerCookie)).status).toBe(403);
    expect((await edit(trip.id, { passengers: 1 }, adminCookie, { origin: "https://evil.example" })).status).toBe(403);
    expect((await edit(trip.id, { passengers: 1 }, "")).status).toBe(401);
    expect((await tripByCode("TRP-0013")).passengers).toBe(trip.passengers);
  });

  it.each([
    [{}, "_form"],
    [{ status: "completed" }, "status"],
    [{ passengers: -1 }, "passengers"],
    [{ revenue: "1e3" }, "revenue"],
    [{ date: "2026-02-30" }, "date"],
    [{ code: "TRP-9999" }, "_form"],
  ])("rejects %j with 400", async (body, field) => {
    const trip = await tripByCode("TRP-0013");
    const response = await edit(trip.id, body);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(json.error.details ?? {}).join()).toMatch(field === "_form" ? /./ : new RegExp(field));
  });

  it("returns 404 for unknown, malformed or deleted trips", async () => {
    expect((await edit("00000000-0000-4000-8000-000000000000", { passengers: 1 })).status).toBe(404);
    expect((await edit("nope", { passengers: 1 })).status).toBe(404);
    const trip = await tripByCode("TRP-0013");
    await deleteTrip(apiRequest(`/api/trips/${trip.id}`, { method: "DELETE", cookie: adminCookie }), ctx(trip.id));
    expect((await edit(trip.id, { passengers: 1 })).status).toBe(404);
  });
});

describe("DELETE /api/trips/:id (soft delete)", () => {
  const remove = (id: string, cookie = adminCookie) =>
    deleteTrip(apiRequest(`/api/trips/${id}`, { method: "DELETE", cookie }), ctx(id));

  it("is admin-only", async () => {
    const trip = await tripByCode("TRP-0001");
    expect((await remove(trip.id, viewerCookie)).status).toBe(403);
    expect((await remove(trip.id, "")).status).toBe(401);
    expect((await list()).body.pagination.total).toBe(15);
  });

  it("hides the trip everywhere but keeps the row", async () => {
    const trip = await tripByCode("TRP-0001");
    const response = await remove(trip.id);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");

    expect((await list("?pageSize=100")).body.trips.map((t) => t.code)).not.toContain("TRP-0001");
    expect((await list()).body.pagination.total).toBe(14);
    expect((await getTrip(apiRequest(`/api/trips/${trip.id}`, { cookie: adminCookie }), ctx(trip.id))).status).toBe(404);
    expect((await history(trip.id)).status).toBe(404);
    expect((await setStatus(trip.id, "cancelled")).status).toBe(404);
    expect((await remove(trip.id)).status).toBe(404);

    const dashboard = (await (await getDashboard(apiRequest("/api/dashboard", { cookie: adminCookie }))).json()) as DashboardData;
    expect(dashboard.summary).toMatchObject({ totalTrips: 14, completedTrips: 8, totalRevenue: "7070.00" });

    const csv = await (await exportTrips(apiRequest("/api/trips/export", { cookie: adminCookie }))).text();
    expect(csv).not.toContain("TRP-0001");

    const [row] = await sql`select deleted_at, deleted_by from trips where id = ${trip.id}`;
    expect(row.deleted_at).toBeInstanceOf(Date);
    expect(row.deleted_by).toBeTruthy();
  });
});

describe("pagination and sorting", () => {
  it("pages through the trips", async () => {
    const first = await list("?pageSize=4");
    expect(first.body.pagination).toEqual({ page: 1, pageSize: 4, total: 15, totalPages: 4 });
    expect(first.body.trips.map((t) => t.code)).toEqual(["TRP-0015", "TRP-0014", "TRP-0013", "TRP-0012"]);
    const last = await list("?pageSize=4&page=4");
    expect(last.body.trips.map((t) => t.code)).toEqual(["TRP-0003", "TRP-0002", "TRP-0001"]);
    expect((await list("?pageSize=4&page=9")).body.trips).toEqual([]);
    expect((await list("?status=cancelled&pageSize=2")).body.pagination).toMatchObject({ total: 3, totalPages: 2 });
  });

  it("sorts by money columns with the code as a stable tie-breaker", async () => {
    const byRevenue = (await list("?sort=revenue&order=asc&pageSize=4")).body.trips.map((t) => t.code);
    expect(byRevenue).toEqual(["TRP-0004", "TRP-0008", "TRP-0012", "TRP-0006"]);
    const byProfit = (await list("?sort=profit&order=desc&pageSize=2")).body.trips.map((t) => t.code);
    expect(byProfit).toEqual(["TRP-0011", "TRP-0003"]); // 720.00, 710.00
    const lowestProfit = (await list("?sort=profit&order=asc&pageSize=1")).body.trips[0];
    expect(lowestProfit.code).toBe("TRP-0012"); // -210.00
    const byDriver = (await list("?sort=driver&order=asc&pageSize=1")).body.trips[0];
    expect(byDriver.driverName).toBe("Ines Calloway");
  });

  it.each(["?page=0", "?page=-1", "?page=1.5", "?pageSize=101", "?sort=password", "?order=up", "?from=2026-12-10&to=2026-12-01"])(
    "rejects %s with 400",
    async (query) => {
      expect((await list(query)).status).toBe(400);
    },
  );
});

describe("dashboard filters", () => {
  async function dashboard(query: string) {
    const response = await getDashboard(apiRequest(`/api/dashboard${query}`, { cookie: viewerCookie }));
    return { status: response.status, body: (await response.json()) as DashboardData };
  }

  it("filters by route", async () => {
    const { body } = await dashboard("?route=Route%20A");
    expect(body.summary).toMatchObject({
      totalTrips: 5,
      completedTrips: 3,
      totalRevenue: "2820.00",
      totalOperatingCost: "1227.50",
      totalProfit: "1592.50",
    });
    expect(body.byRoute.map((r) => r.route)).toEqual(["Route A"]);
  });

  it("filters by an inclusive date range", async () => {
    const { body } = await dashboard("?from=2026-12-01&to=2026-12-10");
    expect(body.summary).toMatchObject({
      totalTrips: 6,
      completedTrips: 5,
      cancelledTrips: 1,
      totalRevenue: "3930.00",
      totalOperatingCost: "2115.75",
      totalProfit: "1814.25",
    });
    expect(body.byDate.map((d) => d.date)).toEqual(["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-08", "2026-12-10"]);
  });

  it("returns zeros for a filter that matches nothing", async () => {
    const { body } = await dashboard("?route=Nowhere");
    expect(body.summary).toMatchObject({ totalTrips: 0, totalRevenue: "0.00" });
    expect(body.byRoute).toEqual([]);
  });

  it.each(["?from=2026-12-10&to=2026-12-01", "?from=yesterday", "?route=" + "x".repeat(200), "?status=completed"])(
    "rejects %s with 400",
    async (query) => {
      expect((await dashboard(query)).status).toBe(400);
    },
  );
});

describe("GET /api/trips/export", () => {
  const exportCsv = (query = "", cookie = viewerCookie) =>
    exportTrips(apiRequest(`/api/trips/export${query}`, { cookie }));

  it("downloads every trip as CSV for a viewer", async () => {
    const response = await exportCsv();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="trips-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const lines = (await response.text()).replace(/^﻿/, "").trimEnd().split("\r\n");
    expect(lines).toHaveLength(16);
    expect(lines[1]).toMatch(/^"TRP-0015","2026-12-23","Route C"/);
  });

  it("respects filters and sort", async () => {
    const text = await (await exportCsv("?route=Route%20A&status=completed&sort=revenue&order=desc")).text();
    const codes = text.split("\r\n").slice(1, -1).map((line) => line.split(",")[0]);
    expect(codes).toEqual(['"TRP-0001"', '"TRP-0009"', '"TRP-0005"']);
  });

  it("neutralises spreadsheet formulas in trip text", async () => {
    await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: { date: "2026-12-30", route: "=HYPERLINK(\"http://x\")", driverName: "@SUM(1)", passengers: 1, revenue: "1.00", operatingCost: "1.00" },
      }),
    );
    const text = await (await exportCsv()).text();
    expect(text).toContain(`"'=HYPERLINK(""http://x"")","'@SUM(1)"`);
  });

  it("needs a session and valid filters", async () => {
    expect((await exportCsv("", "")).status).toBe(401);
    expect((await exportCsv("?page=2")).status).toBe(400);
    expect((await exportCsv("?from=2026-12-10&to=2026-12-01")).status).toBe(400);
  });
});
