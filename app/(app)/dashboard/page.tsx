import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { DashboardFilters, dashboardQuery } from "@/components/dashboard/dashboard-filters";
import { ExportLink } from "@/components/export-link";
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

function ChartCard({ title, subtitle, index, children }: { title: string; subtitle?: string; index: number; children: ReactNode }) {
  const id = `chart-${index}`;
  return (
    <section
      aria-labelledby={id}
      className="rise-in min-w-0 rounded-xl border border-border bg-surface p-5 shadow-card"
      style={{ "--i": index } as React.CSSProperties}
    >
      <h2 id={id} className="text-lg font-semibold text-balance">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm text-muted text-pretty">{subtitle}</p>}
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
        title="Dashboard"
        description={
          <>
            <span className="font-medium text-text">{view}.</span> Money figures count completed trips only.
          </>
        }
        actions={<ExportLink href={`/api/trips/export${dashboardQuery(filter)}`} />}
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
          label="Total trips"
          kind="count"
          value={String(summary.totalTrips)}
          note={`${summary.scheduledTrips} scheduled · ${summary.cancelledTrips} cancelled`}
        />
        <StatCard index={3} label="Completed trips" kind="count" value={String(summary.completedTrips)} />
        <StatCard index={4} label="Total revenue" kind="usd" value={summary.totalRevenue} />
        <StatCard index={5} label="Operating expenses" kind="usd" value={summary.totalOperatingCost} />
        <StatCard
          index={6}
          label="Profit"
          className="sm:col-span-2 lg:col-span-1"
          kind="usd"
          value={summary.totalProfit}
          note={profitNegative ? "Loss: expenses exceed revenue" : "Revenue minus expenses"}
          tone={profitNegative ? "negative" : "positive"}
        />
      </div>

      {summary.totalTrips === 0 ? (
        <p className="rise-in rounded-xl border border-dashed border-border bg-surface p-10 text-center text-muted">
          No trips match these filters.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard index={7} title="Revenue and operating cost by route">
            <RevenueByRouteChart data={byRoute} />
          </ChartCard>
          <ChartCard index={8} title="Profit by route" subtitle="Bars below zero are losses">
            <ProfitByRouteChart data={byRoute} />
          </ChartCard>
          <ChartCard index={9} title="Revenue by trip date">
            <RevenueByDateChart data={byDate} />
          </ChartCard>
          <ChartCard index={10} title="Totals by route">
            <RouteTable data={byRoute} />
          </ChartCard>
        </div>
      )}
    </div>
  );
}
