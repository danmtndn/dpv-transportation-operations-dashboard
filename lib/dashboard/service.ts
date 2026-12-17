import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { trips } from "@/lib/db/schema";

export interface DashboardSummary {
  totalTrips: number;
  completedTrips: number;
  scheduledTrips: number;
  cancelledTrips: number;
  totalRevenue: string;
  totalOperatingCost: string;
  totalProfit: string;
}

export interface MoneyBreakdown {
  revenue: string;
  operatingCost: string;
  profit: string;
}

export interface RouteBreakdown extends MoneyBreakdown {
  route: string;
  completedTrips: number;
}

export interface DateBreakdown extends MoneyBreakdown {
  date: string;
}

export interface DashboardData {
  summary: DashboardSummary;
  byRoute: RouteBreakdown[];
  byDate: DateBreakdown[];
}

const isCompleted = sql`${trips.status} = 'completed'`;
const completedSum = (column: typeof trips.revenue | typeof trips.operatingCost) =>
  sql`coalesce(sum(${column}) filter (where ${isCompleted}), 0)`;
const asMoney = (expression: ReturnType<typeof sql>) =>
  sql<string>`(${expression})::numeric(14,2)::text`;

const moneyColumns = {
  revenue: asMoney(completedSum(trips.revenue)),
  operatingCost: asMoney(completedSum(trips.operatingCost)),
  profit: asMoney(sql`${completedSum(trips.revenue)} - ${completedSum(trips.operatingCost)}`),
};

export async function getDashboardData(): Promise<DashboardData> {
  const db = getDb();

  const [summaryRow] = await db
    .select({
      totalTrips: sql<number>`count(*)::int`,
      completedTrips: sql<number>`(count(*) filter (where ${isCompleted}))::int`,
      scheduledTrips: sql<number>`(count(*) filter (where ${trips.status} = 'scheduled'))::int`,
      cancelledTrips: sql<number>`(count(*) filter (where ${trips.status} = 'cancelled'))::int`,
      ...moneyColumns,
    })
    .from(trips);

  const byRoute = await db
    .select({
      route: trips.route,
      completedTrips: sql<number>`(count(*) filter (where ${isCompleted}))::int`,
      ...moneyColumns,
    })
    .from(trips)
    .groupBy(trips.route)
    .orderBy(asc(trips.route));

  const byDate = await db
    .select({ date: trips.tripDate, ...moneyColumns })
    .from(trips)
    .where(eq(trips.status, "completed"))
    .groupBy(trips.tripDate)
    .orderBy(asc(trips.tripDate));

  return {
    summary: {
      totalTrips: summaryRow.totalTrips,
      completedTrips: summaryRow.completedTrips,
      scheduledTrips: summaryRow.scheduledTrips,
      cancelledTrips: summaryRow.cancelledTrips,
      totalRevenue: summaryRow.revenue,
      totalOperatingCost: summaryRow.operatingCost,
      totalProfit: summaryRow.profit,
    },
    byRoute,
    byDate,
  };
}
