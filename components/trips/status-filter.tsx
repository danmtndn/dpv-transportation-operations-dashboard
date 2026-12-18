import Link from "next/link";
import { tripsHref, type TripsView } from "@/lib/trips/query-string";
import { STATUS_LABELS, TRIP_STATUSES, type TripStatus } from "@/lib/trips/types";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: undefined, label: "All" },
  ...TRIP_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] })),
];

export function StatusFilter({
  view,
  counts,
}: {
  view: TripsView;
  counts: Record<TripStatus | "all", number>;
}) {
  const current = view.status;
  return (
    <nav aria-label="Filter trips by status">
      <ul className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1 shadow-sm sm:inline-grid sm:grid-flow-col sm:grid-cols-none">
        {OPTIONS.map((option) => {
          const active = option.value === current;
          return (
            <li key={option.label}>
              <Link
                href={tripsHref({ ...view, status: option.value, page: 1 })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center justify-between gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium sm:justify-start",
                  active ? "bg-accent text-accent-text" : "text-muted hover:bg-bg hover:text-text",
                )}
              >
                {option.label}
                <span className={cn("text-xs tabular-nums", active ? "text-accent-text" : "text-muted")}>
                  {counts[option.value ?? "all"]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
