"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RouteBreakdown } from "@/lib/dashboard/service";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ChartTooltip } from "./chart-tooltip";

const REVENUE = "var(--series-1)";
const COST = "var(--series-2)";

export function RevenueByRouteChart({ data }: { data: RouteBreakdown[] }) {
  const reduced = useReducedMotion();
  const rows = data.map((row) => ({
    route: row.route,
    revenue: Number(row.revenue),
    operatingCost: Number(row.operatingCost),
    profit: Number(row.profit),
  }));
  const summary = data
    .map((row) => `${row.route}: revenue ${formatUsd(row.revenue)}, cost ${formatUsd(row.operatingCost)}`)
    .join("; ");

  return (
    <figure className="mt-4">
      <figcaption className="sr-only">{summary || "No completed trips yet."}</figcaption>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="route" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
            <YAxis
              tickFormatter={formatUsdCompact}
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: "var(--text-muted)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "var(--row-hover)" }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltip
                    title={String(label)}
                    rows={[
                      { label: "Revenue", value: Number(payload[0].payload.revenue), color: REVENUE },
                      { label: "Operating cost", value: Number(payload[0].payload.operatingCost), color: COST },
                      { label: "Profit", value: Number(payload[0].payload.profit) },
                    ]}
                  />
                ) : null
              }
            />
            <Legend
              iconType="square"
              iconSize={10}
              itemSorter={null}
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value) => <span style={{ color: "var(--text)" }}>{value}</span>}
            />
            <Bar dataKey="revenue" name="Revenue" fill={REVENUE} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduced} animationDuration={700} />
            <Bar dataKey="operatingCost" name="Operating cost" fill={COST} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduced} animationDuration={700} animationBegin={120} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
