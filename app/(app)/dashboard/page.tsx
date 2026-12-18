import type { Metadata } from "next";
import { RevenueByDateChart } from "@/components/dashboard/revenue-by-date-chart";
import { RevenueByRouteChart } from "@/components/dashboard/revenue-by-route-chart";
import { RouteTable } from "@/components/dashboard/route-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card } from "@/components/ui/card";
import { requirePagePermission } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/dashboard/service";
import { formatUsd } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requirePagePermission("dashboard:read");
  const { summary, byRoute, byDate } = await getDashboardData();
  const profitNegative = summary.totalProfit.startsWith("-");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted">Money figures include completed trips only.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total trips"
          value={String(summary.totalTrips)}
          note={`${summary.scheduledTrips} scheduled · ${summary.cancelledTrips} cancelled`}
        />
        <StatCard label="Completed trips" value={String(summary.completedTrips)} />
        <StatCard label="Total revenue" value={formatUsd(summary.totalRevenue)} />
        <StatCard label="Operating expenses" value={formatUsd(summary.totalOperatingCost)} />
        <StatCard
          label="Profit"
          value={formatUsd(summary.totalProfit)}
          note={profitNegative ? "Loss: expenses exceed revenue" : "Revenue minus expenses"}
          tone={profitNegative ? "negative" : "default"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card aria-labelledby="by-route-title">
          <h2 id="by-route-title" className="font-semibold">Revenue vs operating cost by route</h2>
          <p className="text-sm text-muted">Completed trips</p>
          <RevenueByRouteChart data={byRoute} />
          <RouteTable data={byRoute} />
        </Card>
        <Card aria-labelledby="by-date-title">
          <h2 id="by-date-title" className="font-semibold">Revenue by date</h2>
          <p className="text-sm text-muted">Completed trips, per trip date</p>
          <RevenueByDateChart data={byDate} />
        </Card>
      </div>
    </div>
  );
}
