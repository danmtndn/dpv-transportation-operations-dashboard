import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";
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
      className="rise-in grid grid-cols-2 items-end gap-3 rounded-xl border border-border bg-surface p-4 shadow-card [--i:1] sm:flex sm:flex-wrap"
    >
      <InputField id="from" label="From" type="date" defaultValue={filter.from} errors={errors.from} className="sm:w-44" />
      <InputField id="to" label="To" type="date" defaultValue={filter.to} errors={errors.to} className="sm:w-44" />
      <SelectField
        id="route"
        label="Route"
        defaultValue={filter.route ?? ""}
        errors={errors.route}
        className="col-span-2 sm:w-48"
      >
        <option value="">All routes</option>
        {routes.map((route) => (
          <option key={route} value={route}>
            {route}
          </option>
        ))}
      </SelectField>
      <div className="col-span-2 flex gap-2">
        <Button type="submit" className="flex-1 sm:flex-none">
          Apply filters
        </Button>
        {active && (
          <Link href="/dashboard" className={buttonClass("ghost", "flex-1 sm:flex-none")}>
            <RotateCcw aria-hidden className="size-4" /> Clear
          </Link>
        )}
      </div>
    </form>
  );
}
