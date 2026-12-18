import "server-only";
import { and, asc, desc, eq, gte, isNull, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { trips, tripStatusHistory, user, type TripRow } from "@/lib/db/schema";
import { allowedNextStatuses, canTransition } from "./transitions";
import {
  TRIP_STATUSES,
  type Pagination,
  type SortOrder,
  type Trip,
  type TripSortField,
  type TripStatus,
  type TripStatusChange,
} from "./types";
import type { CreateTripInput, UpdateTripInput } from "./validation";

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

/** Soft-deleted trips are invisible everywhere. */
export const isLive = isNull(trips.deletedAt);

export interface TripFilter {
  status?: TripStatus;
  route?: string;
  from?: string;
  to?: string;
}

export function tripFilterWhere(filter: TripFilter): SQL | undefined {
  return and(
    isLive,
    filter.status ? eq(trips.status, filter.status) : undefined,
    filter.route ? eq(trips.route, filter.route) : undefined,
    filter.from ? gte(trips.tripDate, filter.from) : undefined,
    filter.to ? lte(trips.tripDate, filter.to) : undefined,
  );
}

const SORT_COLUMNS: Record<TripSortField, SQL | typeof trips.code> = {
  date: sql`${trips.tripDate}`,
  code: trips.code,
  route: sql`${trips.route}`,
  driver: sql`${trips.driverName}`,
  passengers: sql`${trips.passengers}`,
  revenue: sql`${trips.revenue}`,
  operatingCost: sql`${trips.operatingCost}`,
  profit: sql`(${trips.revenue} - ${trips.operatingCost})`,
  status: sql`${trips.status}`,
};

export interface TripSort {
  sort: TripSortField;
  order: SortOrder;
}

/** The trip code is unique, so it is the tie-breaker that keeps pages stable. */
function orderBy({ sort, order }: TripSort): SQL[] {
  const direction = order === "asc" ? asc : desc;
  const primary = direction(SORT_COLUMNS[sort]);
  return sort === "code" ? [primary] : [primary, direction(trips.code)];
}

export async function listTrips(
  query: TripFilter & TripSort & { page: number; pageSize: number },
): Promise<{ trips: Trip[]; pagination: Pagination }> {
  const db = getDb();
  const where = tripFilterWhere(query);
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(trips)
    .where(where);
  const rows = await db
    .select()
    .from(trips)
    .where(where)
    .orderBy(...orderBy(query))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);
  return {
    trips: rows.map(toTrip),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export const MAX_EXPORT_ROWS = 10_000;

/** All matching trips for CSV export; `null` when there are more than MAX_EXPORT_ROWS. */
export async function listTripsForExport(query: TripFilter & TripSort): Promise<Trip[] | null> {
  const rows = await getDb()
    .select()
    .from(trips)
    .where(tripFilterWhere(query))
    .orderBy(...orderBy(query))
    .limit(MAX_EXPORT_ROWS + 1);
  return rows.length > MAX_EXPORT_ROWS ? null : rows.map(toTrip);
}

export async function getTrip(id: string): Promise<Trip | null> {
  const [row] = await getDb()
    .select()
    .from(trips)
    .where(and(eq(trips.id, id), isLive));
  return row ? toTrip(row) : null;
}

export async function createTrip(input: CreateTripInput, createdBy: string): Promise<Trip> {
  return getDb().transaction(async (tx) => {
    const [row] = await tx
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
    await tx.insert(tripStatusHistory).values({
      tripId: row.id,
      fromStatus: null,
      toStatus: row.status,
      changedBy: createdBy,
    });
    return toTrip(row);
  });
}

export type StatusChangeResult =
  | { ok: true; trip: Trip }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "invalid_transition"; from: TripStatus; allowed: readonly TripStatus[] };

/**
 * Locks the row (`FOR UPDATE`) so two concurrent changes are applied one
 * after the other: the second sees the first one's status and is checked
 * against it. The history row is written in the same transaction.
 */
export async function updateTripStatus(
  id: string,
  status: TripStatus,
  changedBy: string,
): Promise<StatusChangeResult> {
  return getDb().transaction(async (tx) => {
    const [current] = await tx
      .select({ status: trips.status })
      .from(trips)
      .where(and(eq(trips.id, id), isLive))
      .for("update");
    if (!current) return { ok: false, reason: "not_found" };
    if (!canTransition(current.status, status)) {
      return {
        ok: false,
        reason: "invalid_transition",
        from: current.status,
        allowed: allowedNextStatuses(current.status),
      };
    }
    const [row] = await tx.update(trips).set({ status }).where(eq(trips.id, id)).returning();
    await tx.insert(tripStatusHistory).values({
      tripId: id,
      fromStatus: current.status,
      toStatus: status,
      changedBy,
    });
    return { ok: true, trip: toTrip(row) };
  });
}

export async function updateTrip(id: string, input: UpdateTripInput): Promise<Trip | null> {
  const [row] = await getDb()
    .update(trips)
    .set({
      tripDate: input.date,
      route: input.route,
      driverName: input.driverName,
      passengers: input.passengers,
      revenue: input.revenue,
      operatingCost: input.operatingCost,
    })
    .where(and(eq(trips.id, id), isLive))
    .returning();
  return row ? toTrip(row) : null;
}

/** Soft delete. Returns false if the trip does not exist or is already deleted. */
export async function deleteTrip(id: string, deletedBy: string): Promise<boolean> {
  const rows = await getDb()
    .update(trips)
    .set({ deletedAt: new Date(), deletedBy })
    .where(and(eq(trips.id, id), isLive))
    .returning({ id: trips.id });
  return rows.length === 1;
}

/** Oldest first. `null` when the trip does not exist or is deleted. */
export async function listStatusHistory(id: string): Promise<TripStatusChange[] | null> {
  if (!(await getTrip(id))) return null;
  const rows = await getDb()
    .select({
      id: tripStatusHistory.id,
      fromStatus: tripStatusHistory.fromStatus,
      toStatus: tripStatusHistory.toStatus,
      changedAt: tripStatusHistory.changedAt,
      name: user.name,
      email: user.email,
    })
    .from(tripStatusHistory)
    .leftJoin(user, eq(user.id, tripStatusHistory.changedBy))
    .where(eq(tripStatusHistory.tripId, id))
    .orderBy(asc(tripStatusHistory.id));
  return rows.map((row) => ({
    id: row.id,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    changedAt: row.changedAt.toISOString(),
    changedBy: row.email ? { name: row.name ?? row.email, email: row.email } : null,
  }));
}

export async function listRoutes(): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ route: trips.route })
    .from(trips)
    .where(isLive)
    .orderBy(asc(trips.route));
  return rows.map((row) => row.route);
}

export async function countTripsByStatus(): Promise<Record<TripStatus | "all", number>> {
  const rows = await getDb()
    .select({ status: trips.status, count: sql<number>`count(*)::int` })
    .from(trips)
    .where(isLive)
    .groupBy(trips.status);
  const counts = Object.fromEntries(TRIP_STATUSES.map((status) => [status, 0])) as Record<TripStatus, number>;
  for (const row of rows) counts[row.status] = row.count;
  return { all: rows.reduce((sum, row) => sum + row.count, 0), ...counts };
}
