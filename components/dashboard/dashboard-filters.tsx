import { Download, RotateCcw, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InputField, SelectField } from "@/components/ui/field";
import type { DashboardFilter } from "@/lib/trips/validation";

export function dashboardQuery(filter: DashboardFilter): string {
  const params = new URLSearchParams();
  if (filter.from) params.set("from", filter.from);
  if (filter.to) params.set("to", filter.to);
  if (filter.route) params.set("route", filter.route);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** GET form: works without JavaScript, and the filters live in the URL (shareable, bookmarkable). */
export function DashboardFilters({
  filter,
  routes,
  errors,
}: {
  filter: DashboardFilter;
  routes: string[];
  errors: Record<string, string[]>;
}) {
  const active = Boolean(filter.from || filter.to || filter.route);
  return (
    <form
      method="get"
      action="/dashboard"
      aria-label="Dashboard filters"
      className="rise-in flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4 shadow-card [--i:1]"
    >
      <InputField id="from" label="From" type="date" defaultValue={filter.from} errors={errors.from} className="w-40" />
      <InputField id="to" label="To" type="date" defaultValue={filter.to} errors={errors.to} className="w-40" />
      <SelectField id="route" label="Route" defaultValue={filter.route ?? ""} errors={errors.route} className="w-44">
        <option value="">All routes</option>
        {routes.map((route) => (
          <option key={route} value={route}>
            {route}
          </option>
        ))}
      </SelectField>
      <Button type="submit">
        <SlidersHorizontal aria-hidden className="size-4" /> Apply
      </Button>
      {active && (
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted hover:bg-bg hover:text-text"
        >
          <RotateCcw aria-hidden className="size-4" /> Reset
        </Link>
      )}
      <a
        href={`/api/trips/export${dashboardQuery(filter)}`}
        download
        className="ml-auto inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium transition-colors hover:border-accent hover:text-accent"
      >
        <Download aria-hidden className="size-4" /> Export CSV
      </a>
    </form>
  );
}
