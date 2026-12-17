import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { trips, type TripRow } from "@/lib/db/schema";
import type { Trip, TripStatus } from "./types";
import type { CreateTripInput } from "./validation";

export function toTrip(row: TripRow): Trip {
  return {
    id: row.id,
    code: row.code,
    date: row.tripDate,
    route: row.route,
    driverName: row.driverName,
    passengers: row.passengers,
    revenue: row.revenue,
    operatingCost: row.operatingCost,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listTrips(filter: { status?: TripStatus } = {}): Promise<Trip[]> {
  const rows = await getDb()
    .select()
    .from(trips)
    .where(filter.status ? eq(trips.status, filter.status) : undefined)
    .orderBy(desc(trips.tripDate), desc(trips.code));
  return rows.map(toTrip);
}

export async function createTrip(input: CreateTripInput, createdBy: string): Promise<Trip> {
  const [row] = await getDb()
    .insert(trips)
    .values({
      tripDate: input.date,
      route: input.route,
      driverName: input.driverName,
      passengers: input.passengers,
      revenue: input.revenue,
      operatingCost: input.operatingCost,
      status: input.status,
      createdBy,
    })
    .returning();
  return toTrip(row);
}

export async function updateTripStatus(id: string, status: TripStatus): Promise<Trip | null> {
  const [row] = await getDb()
    .update(trips)
    .set({ status })
    .where(eq(trips.id, id))
    .returning();
  return row ? toTrip(row) : null;
}

export async function listRoutes(): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ route: trips.route })
    .from(trips)
    .orderBy(asc(trips.route));
  return rows.map((row) => row.route);
}
