import type { TripStatus } from "./types";

/**
 * Allowed status changes. A completed trip is a financial record, so it is
 * final; fix its numbers with an edit, or delete it. A cancelled trip can be
 * put back on the schedule. The same rule is enforced in Postgres by the
 * `trips_status_transition` trigger (drizzle/0002_*.sql).
 */
export const STATUS_TRANSITIONS: Record<TripStatus, readonly TripStatus[]> = {
  scheduled: ["completed", "cancelled"],
  cancelled: ["scheduled"],
  completed: [],
};

export function allowedNextStatuses(from: TripStatus): readonly TripStatus[] {
  return STATUS_TRANSITIONS[from];
}

export function canTransition(from: TripStatus, to: TripStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}
