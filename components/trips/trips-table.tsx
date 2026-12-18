import Link from "next/link";
import { formatDate, formatUsd, subtractMoney } from "@/lib/format";
import { tripsHref, type TripsView } from "@/lib/trips/query-string";
import type { Trip, TripSortField } from "@/lib/trips/types";
import { cn } from "@/lib/utils";
import { RowActions } from "./row-actions";
import { StatusBadge } from "./status-badge";
import { StatusSelect } from "./status-select";

const th = "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-header-muted";
const td = "px-4 py-3 whitespace-nowrap";
const tdNum = `${td} text-right tabular-nums`;

const COLUMNS: { field: TripSortField; label: string; numeric?: boolean }[] = [
  { field: "code", label: "Trip ID" },
  { field: "date", label: "Date" },
  { field: "route", label: "Route" },
  { field: "driver", label: "Driver" },
  { field: "passengers", label: "Passengers", numeric: true },
  { field: "revenue", label: "Revenue", numeric: true },
  { field: "operatingCost", label: "Operating cost", numeric: true },
  { field: "profit", label: "Profit", numeric: true },
  { field: "status", label: "Status" },
];

function SortHeader({ field, label, numeric, view }: (typeof COLUMNS)[number] & { view: TripsView }) {
  const active = view.sort === field;
  // First click sorts text A→Z and numbers/dates high→low; a second click flips it.
  const firstOrder = numeric || field === "date" ? "desc" : "asc";
  const order = active ? (view.order === "asc" ? "desc" : "asc") : firstOrder;
  return (
    <th
      scope="col"
      aria-sort={active ? (view.order === "asc" ? "ascending" : "descending") : "none"}
      className={cn(th, numeric ? "text-right" : "text-left")}
    >
      <Link
        href={tripsHref({ ...view, sort: field, order, page: 1 })}
        className={cn("inline-flex items-center gap-1 rounded hover:text-header-text", active && "text-header-text")}
      >
        {label}
        <span aria-hidden className={cn("text-[10px]", !active && "opacity-30")}>
          {active && view.order === "asc" ? "▲" : "▼"}
        </span>
      </Link>
    </th>
  );
}

export function TripsTable({
  trips,
  view,
  routes,
  canUpdateStatus,
  canEdit,
  canDelete,
}: {
  trips: Trip[];
  view: TripsView;
  routes: string[];
  canUpdateStatus: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  if (trips.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center text-muted">
        No trips match this filter.
      </div>
    );
  }

  return (
    <div className="relative overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
      <table className="w-full text-sm">
        <caption className="sr-only">Trips. Column headers sort the list.</caption>
        <thead className="bg-header">
          <tr>
            {COLUMNS.map((column) => (
              <SortHeader key={column.field} {...column} view={view} />
            ))}
            <th scope="col" className={cn(th, "text-right")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {trips.map((trip) => {
            const profit = subtractMoney(trip.revenue, trip.operatingCost);
            return (
              <tr key={trip.id} className="transition-colors hover:bg-row-hover">
                <th scope="row" className={`${td} text-left font-mono text-xs font-medium`}>{trip.code}</th>
                <td className={td}>{formatDate(trip.date)}</td>
                <td className={td}>{trip.route}</td>
                <td className={td}>{trip.driverName}</td>
                <td className={tdNum}>{trip.passengers}</td>
                <td className={tdNum}>{formatUsd(trip.revenue)}</td>
                <td className={tdNum}>{formatUsd(trip.operatingCost)}</td>
                <td className={cn(tdNum, profit.startsWith("-") && "text-danger")}>{formatUsd(profit)}</td>
                <td className={td}>
                  {canUpdateStatus ? (
                    <StatusSelect key={trip.status} tripId={trip.id} tripCode={trip.code} status={trip.status} />
                  ) : (
                    <StatusBadge status={trip.status} />
                  )}
                </td>
                <td className={`${td} text-right`}>
                  <RowActions trip={trip} routes={routes} canEdit={canEdit} canDelete={canDelete} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
