import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/trips/pagination";
import { StatusFilter } from "@/components/trips/status-filter";
import { AddTripButton } from "@/components/trips/trip-form-dialog";
import { TripsTable } from "@/components/trips/trips-table";
import { can } from "@/lib/auth/permissions";
import { requirePagePermission } from "@/lib/auth/session";
import { TRIPS_PAGE_SIZE, tripsExportHref, tripsHref, type TripsView } from "@/lib/trips/query-string";
import { countTripsByStatus, listRoutes, listTrips } from "@/lib/trips/service";
import { listTripsQuerySchema } from "@/lib/trips/validation";

export const metadata: Metadata = { title: "Trips" };

function firstValues(params: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
}

export default async function TripsPage({ searchParams }: PageProps<"/trips">) {
  const user = await requirePagePermission("trip:read");
  const raw = firstValues(await searchParams);
  // The list only exposes status, sort and page; anything else in the URL is dropped.
  const parsed = listTripsQuerySchema.safeParse({
    status: raw.status,
    sort: raw.sort,
    order: raw.order,
    page: raw.page,
    pageSize: String(TRIPS_PAGE_SIZE),
  });
  if (!parsed.success) redirect("/trips");
  const query = parsed.data;
  const view: TripsView = { status: query.status, sort: query.sort, order: query.order, page: query.page };

  const [{ trips, pagination }, counts, routes] = await Promise.all([
    listTrips(query),
    countTripsByStatus(),
    listRoutes(),
  ]);
  if (query.page > pagination.totalPages) redirect(tripsHref({ ...view, page: pagination.totalPages }));

  const canCreate = can(user.role, "trip:create");
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Trips"
        description={canCreate ? "Add, edit and update trips. Every status change is recorded." : "You have view-only access."}
        actions={
          <>
            <a
              href={tripsExportHref(view)}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:border-accent hover:text-accent"
              download
            >
              Export CSV
            </a>
            {canCreate && <AddTripButton routes={routes} />}
          </>
        }
      />
      <StatusFilter view={view} counts={counts} />
      <TripsTable
        trips={trips}
        view={view}
        routes={routes}
        canUpdateStatus={can(user.role, "trip:update-status")}
        canEdit={can(user.role, "trip:update")}
        canDelete={can(user.role, "trip:delete")}
      />
      <Pagination pagination={pagination} view={view} />
    </div>
  );
}
