import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

export function StatCard({
  label,
  value,
  kind,
  icon: Icon,
  note,
  tone = "default",
  index = 0,
}: {
  label: string;
  value: string;
  kind: "count" | "usd";
  icon: LucideIcon;
  note?: string;
  tone?: "default" | "negative" | "positive";
  index?: number;
}) {
  return (
    <div
      className="rise-in card-lift relative overflow-hidden rounded-xl border border-border bg-surface p-4 shadow-card"
      style={{ "--i": index } as React.CSSProperties}
    >
      <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-brand-green via-glow to-transparent opacity-70" />
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted">{label}</p>
        <Icon aria-hidden className="size-4 shrink-0 text-accent" />
      </div>
      <p
        className={cn(
          "mt-2 text-2xl font-bold tracking-tight tabular-nums",
          tone === "negative" && "text-danger",
        )}
      >
        <CountUp value={value} kind={kind} />
      </p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}
