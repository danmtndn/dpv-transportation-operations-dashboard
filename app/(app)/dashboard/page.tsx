import { Banknote, Bus, CircleCheck, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { ProfitByRouteChart } from "@/components/dashboard/profit-by-route-chart";
import { RevenueByDateChart } from "@/components/dashboard/revenue-by-date-chart";
import { RevenueByRouteChart } from "@/components/dashboard/revenue-by-route-chart";
import { RouteTable } from "@/components/dashboard/route-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { toFieldErrors } from "@/lib/api/errors";
import { requirePagePermission } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/dashboard/service";
import { formatDate } from "@/lib/format";
import { listRoutes } from "@/lib/trips/service";
import { dashboardQuerySchema, type DashboardFilter } from "@/lib/trips/validation";

export const metadata: Metadata = { title: "Dashboard" };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function describe(filter: DashboardFilter): string {
  const parts = [filter.route ?? "All routes"];
  if (filter.from && filter.to) parts.push(`${formatDate(filter.from)} – ${formatDate(filter.to)}`);
  else if (filter.from) parts.push(`from ${formatDate(filter.from)}`);
  else if (filter.to) parts.push(`until ${formatDate(filter.to)}`);
  else parts.push("all dates");
  return parts.join(" · ");
}

function ChartCard({ title, subtitle, index, children }: { title: string; subtitle: string; index: number; children: ReactNode }) {
  const id = `chart-${index}`;
  return (
    <section
      aria-labelledby={id}
      className="rise-in min-w-0 rounded-xl border border-border bg-surface p-5 shadow-card"
      style={{ "--i": index } as React.CSSProperties}
    >
      <h2 id={id} className="font-semibold">{title}</h2>
      <p className="text-sm text-muted">{subtitle}</p>
      {children}
    </section>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  await requirePagePermission("dashboard:read");
  const raw = await searchParams;
  const parsed = dashboardQuerySchema.safeParse({ from: first(raw.from), to: first(raw.to), route: first(raw.route) });
  const filter: DashboardFilter = parsed.success ? parsed.data : {};
  const errors = parsed.success ? {} : toFieldErrors(parsed.error);

  const [{ summary, byRoute, byDate }, routes] = await Promise.all([getDashboardData(filter), listRoutes()]);
  const profitNegative = summary.totalProfit.startsWith("-");
  const view = describe(filter);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description={
          <>
            Money figures include completed trips only. <span className="font-medium text-text">{view}</span>
          </>
        }
      />

      <DashboardFilters filter={filter} routes={routes} errors={errors} />
      {!parsed.success && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          Those filters are not valid, so all trips are shown. Fix the highlighted fields and apply again.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          index={2}
          icon={Bus}
          label="Total trips"
          kind="count"
          value={String(summary.totalTrips)}
          note={`${summary.scheduledTrips} scheduled · ${summary.cancelledTrips} cancelled`}
        />
        <StatCard index={3} icon={CircleCheck} label="Completed trips" kind="count" value={String(summary.completedTrips)} />
        <StatCard index={4} icon={Banknote} label="Total revenue" kind="usd" value={summary.totalRevenue} />
        <StatCard index={5} icon={Receipt} label="Operating expenses" kind="usd" value={summary.totalOperatingCost} />
        <StatCard
          index={6}
          icon={profitNegative ? TrendingDown : TrendingUp}
          label="Profit"
          kind="usd"
          value={summary.totalProfit}
          note={profitNegative ? "Loss: expenses exceed revenue" : "Revenue minus expenses"}
          tone={profitNegative ? "negative" : "default"}
        />
      </div>

      {summary.totalTrips === 0 ? (
        <p className="rise-in rounded-xl border border-dashed border-border bg-surface p-10 text-center text-muted">
          No trips match these filters.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard index={7} title="Revenue vs operating cost by route" subtitle="Completed trips">
            <RevenueByRouteChart data={byRoute} />
          </ChartCard>
          <ChartCard index={8} title="Profit by route" subtitle="Completed trips; bars below zero are losses">
            <ProfitByRouteChart data={byRoute} />
          </ChartCard>
          <ChartCard index={9} title="Revenue by date" subtitle="Completed trips, per trip date">
            <RevenueByDateChart data={byDate} />
          </ChartCard>
          <ChartCard index={10} title="Totals by route" subtitle="Completed trips">
            <RouteTable data={byRoute} />
          </ChartCard>
        </div>
      )}
    </div>
  );
}
