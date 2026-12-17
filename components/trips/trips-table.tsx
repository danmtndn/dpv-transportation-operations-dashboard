import { formatDate, formatUsd, subtractMoney } from "@/lib/format";
import type { Trip } from "@/lib/trips/types";
import { StatusBadge } from "./status-badge";
import { StatusSelect } from "./status-select";

const th = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted";
const thNum = `${th} text-right`;
const td = "px-4 py-3 whitespace-nowrap";
const tdNum = `${td} text-right tabular-nums`;

export function TripsTable({ trips, canUpdateStatus }: { trips: Trip[]; canUpdateStatus: boolean }) {
  if (trips.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-surface p-10 text-center text-muted">
        No trips match this filter.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
      <table className="w-full text-sm">
        <caption className="sr-only">Trips, newest first</caption>
        <thead className="border-b border-border bg-bg/60">
          <tr>
            <th scope="col" className={th}>Trip ID</th>
            <th scope="col" className={th}>Date</th>
            <th scope="col" className={th}>Route</th>
            <th scope="col" className={th}>Driver</th>
            <th scope="col" className={thNum}>Passengers</th>
            <th scope="col" className={thNum}>Revenue</th>
            <th scope="col" className={thNum}>Operating cost</th>
            <th scope="col" className={thNum}>Profit</th>
            <th scope="col" className={th}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {trips.map((trip) => {
            const profit = subtractMoney(trip.revenue, trip.operatingCost);
            return (
              <tr key={trip.id} className="hover:bg-bg/50">
                <th scope="row" className={`${td} text-left font-mono text-xs font-medium`}>{trip.code}</th>
                <td className={td}>{formatDate(trip.date)}</td>
                <td className={td}>{trip.route}</td>
                <td className={td}>{trip.driverName}</td>
                <td className={tdNum}>{trip.passengers}</td>
                <td className={tdNum}>{formatUsd(trip.revenue)}</td>
                <td className={tdNum}>{formatUsd(trip.operatingCost)}</td>
                <td className={`${tdNum} ${profit.startsWith("-") ? "text-danger" : ""}`}>{formatUsd(profit)}</td>
                <td className={td}>
                  {canUpdateStatus ? (
                    <StatusSelect tripId={trip.id} tripCode={trip.code} status={trip.status} />
                  ) : (
                    <StatusBadge status={trip.status} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
