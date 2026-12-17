import { beforeAll, describe, expect, it } from "vitest";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import { GET as listTrips, POST as createTrip } from "@/app/api/trips/route";
import { PATCH as updateStatus } from "@/app/api/trips/[id]/status/route";
import type { DashboardData } from "@/lib/dashboard/service";
import type { Trip } from "@/lib/trips/types";
import { ADMIN, VIEWER, apiRequest, resetDatabase, routeContext, sessionCookie } from "./support/helpers";

let adminCookie: string;
let viewerCookie: string;

beforeAll(async () => {
  await resetDatabase();
  adminCookie = await sessionCookie(ADMIN);
  viewerCookie = await sessionCookie(VIEWER);
});

async function dashboard(cookie = viewerCookie): Promise<DashboardData> {
  const response = await getDashboard(apiRequest("/api/dashboard", { cookie }));
  expect(response.status).toBe(200);
  return (await response.json()) as DashboardData;
}

describe("GET /api/dashboard", () => {
  it("returns 401 without a session", async () => {
    expect((await getDashboard(apiRequest("/api/dashboard"))).status).toBe(401);
  });

  // Hand-calculated from scripts/lib/seed.ts (completed trips only).
  it("matches the seed totals", async () => {
    const data = await dashboard();
    expect(data.summary).toEqual({
      totalTrips: 15,
      completedTrips: 9,
      scheduledTrips: 3,
      cancelledTrips: 3,
      totalRevenue: "8090.00",
      totalOperatingCost: "3955.75",
      totalProfit: "4134.25",
    });
    expect(data.byRoute).toEqual([
      { route: "Route A", completedTrips: 3, revenue: "2820.00", operatingCost: "1227.50", profit: "1592.50" },
      { route: "Route B", completedTrips: 3, revenue: "1650.00", operatingCost: "1163.25", profit: "486.75" },
      { route: "Route C", completedTrips: 3, revenue: "3620.00", operatingCost: "1565.00", profit: "2055.00" },
    ]);
    expect(data.byDate).toHaveLength(9);
    expect(data.byDate[0]).toEqual({ date: "2026-11-24", revenue: "1020.00", operatingCost: "410.00", profit: "610.00" });
  });

  it("ignores scheduled and cancelled money, then counts a trip once it is completed", async () => {
    const created = await createTrip(
      apiRequest("/api/trips", {
        method: "POST",
        cookie: adminCookie,
        body: { date: "2026-12-29", route: "Route D", driverName: "Quin Marlow", passengers: 10, revenue: "100.10", operatingCost: "50.05" },
      }),
    );
    const { trip } = (await created.json()) as { trip: Trip };

    let data = await dashboard();
    expect(data.summary.totalTrips).toBe(16);
    expect(data.summary.totalRevenue).toBe("8090.00");
    expect(data.byRoute.find((row) => row.route === "Route D")).toEqual({
      route: "Route D", completedTrips: 0, revenue: "0.00", operatingCost: "0.00", profit: "0.00",
    });

    await updateStatus(
      apiRequest(`/api/trips/${trip.id}/status`, { method: "PATCH", cookie: adminCookie, body: { status: "completed" } }),
      routeContext({ id: trip.id }),
    );
    data = await dashboard();
    expect(data.summary).toMatchObject({
      completedTrips: 10,
      scheduledTrips: 3,
      totalRevenue: "8190.10",
      totalOperatingCost: "4005.80",
      totalProfit: "4184.30",
    });

    const list = await listTrips(apiRequest("/api/trips?status=completed", { cookie: viewerCookie }));
    expect(((await list.json()) as { trips: Trip[] }).trips).toHaveLength(10);
  });
});
