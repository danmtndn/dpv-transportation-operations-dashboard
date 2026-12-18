import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

export function StatCard({
  label,
  value,
  kind,
  note,
  tone = "default",
  index = 0,
  className,
}: {
  label: string;
  value: string;
  kind: "count" | "usd";
  note?: string;
  tone?: "default" | "negative" | "positive";
  index?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("rise-in min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card", className)}
      style={{ "--i": index } as React.CSSProperties}
    >
      <p className="text-sm font-medium text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 whitespace-nowrap text-[1.625rem] font-bold leading-tight tracking-tight tabular-nums",
          tone === "negative" && "text-danger",
          tone === "positive" && "text-accent",
        )}
      >
        <CountUp value={value} kind={kind} />
      </p>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}
