export const TRIP_STATUSES = ["scheduled", "completed", "cancelled"] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

export const STATUS_LABELS: Record<TripStatus, string> = {
  scheduled: "Scheduled",
  completed: "Completed",
  cancelled: "Cancelled",
};

export interface Trip {
  id: string;
  code: string;
  date: string;
  route: string;
  driverName: string;
  passengers: number;
  revenue: string;
  operatingCost: string;
  status: TripStatus;
  createdAt: string;
  updatedAt: string;
}

export function isTripStatus(value: unknown): value is TripStatus {
  return typeof value === "string" && (TRIP_STATUSES as readonly string[]).includes(value);
}
