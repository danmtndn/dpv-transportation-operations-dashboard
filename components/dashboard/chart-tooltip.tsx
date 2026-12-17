import { formatUsd } from "@/lib/format";

export interface TooltipRow {
  label: string;
  value: number;
  color?: string;
}

export function ChartTooltip({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-sm shadow-md">
      <p className="font-semibold">{title}</p>
      <dl className="mt-1 space-y-0.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-2 text-muted">
              {row.color && <span aria-hidden className="size-2.5 rounded-sm" style={{ background: row.color }} />}
              {row.label}
            </dt>
            <dd className="tabular-nums">{formatUsd(row.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
