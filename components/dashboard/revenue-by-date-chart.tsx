"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DateBreakdown } from "@/lib/dashboard/service";
import { formatDate, formatShortDate, formatUsd, formatUsdCompact } from "@/lib/format";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ChartTooltip } from "./chart-tooltip";

const REVENUE = "var(--series-1)";

export function RevenueByDateChart({ data }: { data: DateBreakdown[] }) {
  const reduced = useReducedMotion();
  const rows = data.map((row) => ({
    date: row.date,
    revenue: Number(row.revenue),
    operatingCost: Number(row.operatingCost),
    profit: Number(row.profit),
  }));

  if (rows.length === 0) {
    return <p className="mt-4 text-sm text-muted">No completed trips in this view.</p>;
  }

  const summary = data.map((row) => `${formatDate(row.date)}: ${formatUsd(row.revenue)}`).join("; ");

  return (
    <figure className="mt-4">
      <figcaption className="sr-only">Revenue by date. {summary}</figcaption>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              tick={{ fill: "var(--text-muted)", fontSize: 12 }}
              minTickGap={16}
            />
            <YAxis
              tickFormatter={formatUsdCompact}
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: "var(--text-muted)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ stroke: "var(--text-muted)", strokeDasharray: "3 3" }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltip
                    title={formatDate(String(label))}
                    rows={[
                      { label: "Revenue", value: Number(payload[0].payload.revenue), color: REVENUE },
                      { label: "Operating cost", value: Number(payload[0].payload.operatingCost) },
                      { label: "Profit", value: Number(payload[0].payload.profit) },
                    ]}
                  />
                ) : null
              }
            />
            <Line
              type="monotone"
              dataKey="revenue"
              name="Revenue"
              stroke={REVENUE}
              strokeWidth={2}
              dot={{ r: 4, fill: REVENUE, stroke: "var(--surface)", strokeWidth: 2 }}
              activeDot={{ r: 6, stroke: "var(--surface)", strokeWidth: 2 }}
              isAnimationActive={!reduced}
              animationDuration={900}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
