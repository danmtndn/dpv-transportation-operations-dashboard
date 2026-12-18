import type { SortOrder, TripSortField, TripStatus } from "./types";

export interface TripsView {
  status?: TripStatus;
  sort: TripSortField;
  order: SortOrder;
  page: number;
}

export const DEFAULT_SORT: TripSortField = "date";
export const DEFAULT_ORDER: SortOrder = "desc";
export const TRIPS_PAGE_SIZE = 10;

/** Query string for the trips list, leaving defaults out so URLs stay short. */
export function tripsQuery(view: Partial<TripsView>): string {
  const params = new URLSearchParams();
  if (view.status) params.set("status", view.status);
  if (view.sort && view.sort !== DEFAULT_SORT) params.set("sort", view.sort);
  if (view.order && view.order !== DEFAULT_ORDER) params.set("order", view.order);
  if (view.page && view.page > 1) params.set("page", String(view.page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function tripsHref(view: Partial<TripsView>): string {
  return `/trips${tripsQuery(view)}`;
}

/** Export link for the same filter and sort as the list (all pages). */
export function tripsExportHref(view: Partial<TripsView>): string {
  return `/api/trips/export${tripsQuery({ ...view, page: undefined })}`;
}
