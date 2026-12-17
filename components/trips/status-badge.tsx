import { STATUS_LABELS, type TripStatus } from "@/lib/trips/types";
import { cn } from "@/lib/utils";

const styles: Record<TripStatus, string> = {
  scheduled: "bg-scheduled-bg text-scheduled",
  completed: "bg-completed-bg text-completed",
  cancelled: "bg-cancelled-bg text-cancelled",
};

export function StatusBadge({ status }: { status: TripStatus }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", styles[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}
