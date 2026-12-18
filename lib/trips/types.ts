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

export interface TripStatusChange {
  id: number;
  fromStatus: TripStatus | null;
  toStatus: TripStatus;
  changedAt: string;
  changedBy: { name: string; email: string } | null;
}

export const TRIP_SORT_FIELDS = [
  "date",
  "code",
  "route",
  "driver",
  "passengers",
  "revenue",
  "operatingCost",
  "profit",
  "status",
] as const;
export type TripSortField = (typeof TRIP_SORT_FIELDS)[number];
export type SortOrder = "asc" | "desc";

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
