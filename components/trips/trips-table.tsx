import Link from "next/link";
import { formatDate, formatUsd, subtractMoney } from "@/lib/format";
import { tripsHref, type TripsView } from "@/lib/trips/query-string";
import type { Trip, TripSortField } from "@/lib/trips/types";
import { cn } from "@/lib/utils";
import { RowActions } from "./row-actions";
import { SortMenu } from "./sort-menu";
import { StatusBadge } from "./status-badge";
import { StatusSelect } from "./status-select";

const th = "px-3 py-3 align-bottom text-sm font-medium text-muted";
const td = "px-3 py-2.5";
const tdNum = `${td} whitespace-nowrap text-right tabular-nums`;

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
        className={cn("inline-flex items-center gap-1 rounded hover:text-text", active && "text-text")}
      >
        {label}
        <span aria-hidden className={cn("text-[10px]", !active && "opacity-30")}>
          {active && view.order === "asc" ? "▲" : "▼"}
        </span>
      </Link>
    </th>
  );
}

interface Props {
  trips: Trip[];
  view: TripsView;
  routes: string[];
  canUpdateStatus: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

function Status({ trip, canUpdateStatus }: { trip: Trip; canUpdateStatus: boolean }) {
  return canUpdateStatus ? (
    <StatusSelect key={trip.status} tripId={trip.id} tripCode={trip.code} status={trip.status} />
  ) : (
    <StatusBadge status={trip.status} />
  );
}

/**
 * A table on wide screens (≥1280px), cards below that, so no layout needs
 * sideways scrolling. Each layout is hidden with `display: none` in the
 * other, which also removes it from the accessibility tree.
 */
export function TripsTable(props: Props) {
  const { trips, view } = props;
  if (trips.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center text-muted">
        No trips match this filter.
      </div>
    );
  }
  return (
    <>
      <div className="xl:hidden">
        <SortMenu view={view} />
        <TripCards {...props} />
      </div>
      <WideTable {...props} />
    </>
  );
}

function WideTable({ trips, view, routes, canUpdateStatus, canEdit, canDelete }: Props) {
  return (
    <div className="hidden rounded-xl border border-border bg-surface shadow-card xl:block">
      <table className="w-full text-sm">
        <caption className="sr-only">Trips. Column headers sort the list.</caption>
        <thead className="border-b border-border">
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
                <th scope="row" className={cn(td, "whitespace-nowrap text-left font-mono text-xs font-medium")}>
                  {trip.code}
                </th>
                <td className={cn(td, "whitespace-nowrap")}>{formatDate(trip.date)}</td>
                <td className={cn(td, "[overflow-wrap:anywhere]")}>{trip.route}</td>
                <td className={cn(td, "[overflow-wrap:anywhere]")}>{trip.driverName}</td>
                <td className={tdNum}>{trip.passengers}</td>
                <td className={tdNum}>{formatUsd(trip.revenue)}</td>
                <td className={tdNum}>{formatUsd(trip.operatingCost)}</td>
                <td className={cn(tdNum, profit.startsWith("-") && "text-danger")}>{formatUsd(profit)}</td>
                <td className={td}>
                  <Status trip={trip} canUpdateStatus={canUpdateStatus} />
                </td>
                <td className={cn(td, "text-right")}>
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

function TripCards({ trips, routes, canUpdateStatus, canEdit, canDelete }: Props) {
  return (
    <ul aria-label="Trips" className="mt-3 grid gap-3 md:grid-cols-2">
      {trips.map((trip) => {
        const profit = subtractMoney(trip.revenue, trip.operatingCost);
        return (
          <li key={trip.id} className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
            <p className="font-semibold [overflow-wrap:anywhere]">
              {trip.route} <span className="whitespace-nowrap font-normal text-muted">· {formatDate(trip.date)}</span>
            </p>
            <p className="text-sm text-muted [overflow-wrap:anywhere]">
              <span className="font-mono text-xs">{trip.code}</span> · {trip.driverName}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm tabular-nums sm:grid-cols-4">
              <div>
                <dt className="text-muted">Passengers</dt>
                <dd>{trip.passengers}</dd>
              </div>
              <div>
                <dt className="text-muted">Revenue</dt>
                <dd className="whitespace-nowrap">{formatUsd(trip.revenue)}</dd>
              </div>
              <div>
                <dt className="text-muted">Operating cost</dt>
                <dd className="whitespace-nowrap">{formatUsd(trip.operatingCost)}</dd>
              </div>
              <div>
                <dt className="text-muted">Profit</dt>
                <dd className={cn("whitespace-nowrap font-medium", profit.startsWith("-") && "text-danger")}>
                  {formatUsd(profit)}
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
              <Status trip={trip} canUpdateStatus={canUpdateStatus} />
              <RowActions trip={trip} routes={routes} canEdit={canEdit} canDelete={canDelete} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
