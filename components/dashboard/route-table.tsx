import type { RouteBreakdown } from "@/lib/dashboard/service";
import { formatUsd } from "@/lib/format";

export function RouteTable({ data }: { data: RouteBreakdown[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Completed-trip totals by route</caption>
        <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
          <tr>
            <th scope="col" className="py-2 text-left font-semibold">Route</th>
            <th scope="col" className="py-2 pl-4 text-right font-semibold">Trips</th>
            <th scope="col" className="py-2 pl-4 text-right font-semibold">Revenue</th>
            <th scope="col" className="py-2 pl-4 text-right font-semibold">Cost</th>
            <th scope="col" className="py-2 pl-4 text-right font-semibold">Profit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">
          {data.map((row) => (
            <tr key={row.route}>
              <th scope="row" className="max-w-48 break-words py-2 text-left font-medium">{row.route}</th>
              <td className="py-2 pl-4 text-right">{row.completedTrips}</td>
              <td className="py-2 pl-4 text-right">{formatUsd(row.revenue)}</td>
              <td className="py-2 pl-4 text-right">{formatUsd(row.operatingCost)}</td>
              <td className={`py-2 pl-4 text-right ${row.profit.startsWith("-") ? "text-danger" : ""}`}>
                {formatUsd(row.profit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
