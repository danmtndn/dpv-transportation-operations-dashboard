"use client";

import { useRouter } from "next/navigation";
import { tripsHref, type TripsView } from "@/lib/trips/query-string";
import type { SortOrder, TripSortField } from "@/lib/trips/types";

const OPTIONS: { sort: TripSortField; order: SortOrder; label: string }[] = [
  { sort: "date", order: "desc", label: "Date, newest first" },
  { sort: "date", order: "asc", label: "Date, oldest first" },
  { sort: "profit", order: "desc", label: "Profit, highest first" },
  { sort: "profit", order: "asc", label: "Profit, lowest first" },
  { sort: "revenue", order: "desc", label: "Revenue, highest first" },
  { sort: "operatingCost", order: "desc", label: "Operating cost, highest first" },
  { sort: "passengers", order: "desc", label: "Passengers, most first" },
  { sort: "route", order: "asc", label: "Route, A to Z" },
  { sort: "driver", order: "asc", label: "Driver, A to Z" },
  { sort: "status", order: "asc", label: "Status" },
  { sort: "code", order: "asc", label: "Trip ID" },
];

/** Sorting for the card layout, where there are no column headers to click. */
export function SortMenu({ view }: { view: TripsView }) {
  const router = useRouter();
  const current = `${view.sort}:${view.order}`;
  const known = OPTIONS.some((option) => `${option.sort}:${option.order}` === current);
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="shrink-0 font-medium">Sort by</span>
      <select
        value={current}
        onChange={(event) => {
          const [sort, order] = event.target.value.split(":") as [TripSortField, SortOrder];
          router.push(tripsHref({ ...view, sort, order, page: 1 }));
        }}
        className="h-10 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-base text-text sm:flex-none sm:text-sm"
      >
        {!known && <option value={current}>Custom order</option>}
        {OPTIONS.map((option) => (
          <option key={`${option.sort}:${option.order}`} value={`${option.sort}:${option.order}`}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
