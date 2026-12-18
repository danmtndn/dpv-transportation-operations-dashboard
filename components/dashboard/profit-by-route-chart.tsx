"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RouteBreakdown } from "@/lib/dashboard/service";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ChartTooltip } from "./chart-tooltip";

const PROFIT = "var(--series-profit)";

interface BarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  value?: number | [number, number];
}

/** Rounded at the data end, square at the zero line, for gains and losses alike. */
function ProfitBar({ x = 0, y = 0, width = 0, height = 0, value }: BarShapeProps) {
  const top = Math.min(y, y + height);
  const h = Math.abs(height);
  if (h === 0 || width === 0) return null;
  const r = Math.min(4, h, width / 2);
  const amount = Array.isArray(value) ? value[1] - value[0] : (value ?? 0);
  const right = x + width;
  const bottom = top + h;
  const d =
    amount >= 0
      ? `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${right - r}Q${right},${top} ${right},${top + r}V${bottom}Z`
      : `M${x},${top}V${bottom - r}Q${x},${bottom} ${x + r},${bottom}H${right - r}Q${right},${bottom} ${right},${bottom - r}V${top}Z`;
  return <path d={d} fill={PROFIT} />;
}

export function ProfitByRouteChart({ data }: { data: RouteBreakdown[] }) {
  const reduced = useReducedMotion();
  const rows = data.map((row) => ({ route: row.route, profit: Number(row.profit), trips: row.completedTrips }));
  const summary = data.map((row) => `${row.route}: ${formatUsd(row.profit)}`).join("; ");

  return (
    <figure className="mt-4">
      <figcaption className="sr-only">Profit by route. {summary || "No completed trips."}</figcaption>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="route" tickLine={false} axisLine={false} tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
            <YAxis
              tickFormatter={formatUsdCompact}
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: "var(--text-muted)", fontSize: 12 }}
            />
            <ReferenceLine y={0} stroke="var(--text-muted)" strokeOpacity={0.6} />
            <Tooltip
              cursor={{ fill: "var(--row-hover)" }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltip
                    title={String(label)}
                    rows={[{ label: "Profit", value: Number(payload[0].payload.profit), color: PROFIT }]}
                  />
                ) : null
              }
            />
            <Bar
              dataKey="profit"
              name="Profit"
              shape={<ProfitBar />}
              maxBarSize={44}
              isAnimationActive={!reduced}
              animationDuration={700}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
