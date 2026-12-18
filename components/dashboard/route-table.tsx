import type { RouteBreakdown } from "@/lib/dashboard/service";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

const loss = (value: string) => value.startsWith("-") && "text-danger";

/** A table from `sm` up; on phones each route is a short block, so nothing scrolls sideways. */
export function RouteTable({ data }: { data: RouteBreakdown[] }) {
  return (
    <>
      <ul className="mt-4 divide-y divide-border sm:hidden">
        {data.map((row) => (
          <li key={row.route} className="py-3 first:pt-0">
            <p className="font-medium">
              {row.route} <span className="font-normal text-muted">· {row.completedTrips} {row.completedTrips === 1 ? "trip" : "trips"}</span>
            </p>
            <dl className="mt-1 grid grid-cols-3 gap-2 text-sm tabular-nums">
              <div>
                <dt className="text-muted">Revenue</dt>
                <dd className="whitespace-nowrap">{formatUsd(row.revenue)}</dd>
              </div>
              <div>
                <dt className="text-muted">Cost</dt>
                <dd className="whitespace-nowrap">{formatUsd(row.operatingCost)}</dd>
              </div>
              <div>
                <dt className="text-muted">Profit</dt>
                <dd className={cn("whitespace-nowrap font-medium", loss(row.profit))}>{formatUsd(row.profit)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      <table className="mt-4 hidden w-full text-sm sm:table">
        <caption className="sr-only">Completed-trip totals by route</caption>
        <thead className="border-b border-border text-muted">
          <tr>
            <th scope="col" className="py-2 text-left font-medium">Route</th>
            <th scope="col" className="py-2 pl-4 text-right font-medium">Trips</th>
            <th scope="col" className="py-2 pl-4 text-right font-medium">Revenue</th>
            <th scope="col" className="py-2 pl-4 text-right font-medium">Cost</th>
            <th scope="col" className="py-2 pl-4 text-right font-medium">Profit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">
          {data.map((row) => (
            <tr key={row.route}>
              <th scope="row" className="py-2.5 text-left font-medium [overflow-wrap:anywhere]">{row.route}</th>
              <td className="py-2.5 pl-4 text-right">{row.completedTrips}</td>
              <td className="whitespace-nowrap py-2.5 pl-4 text-right">{formatUsd(row.revenue)}</td>
              <td className="whitespace-nowrap py-2.5 pl-4 text-right">{formatUsd(row.operatingCost)}</td>
              <td className={cn("whitespace-nowrap py-2.5 pl-4 text-right font-medium", loss(row.profit))}>
                {formatUsd(row.profit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
