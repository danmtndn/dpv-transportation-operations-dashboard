import type { Metadata } from "next";
import { AddTripDialog } from "@/components/trips/add-trip-dialog";
import { StatusFilter } from "@/components/trips/status-filter";
import { TripsTable } from "@/components/trips/trips-table";
import { requirePagePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { countTripsByStatus, listRoutes, listTrips } from "@/lib/trips/service";
import { isTripStatus } from "@/lib/trips/types";

export const metadata: Metadata = { title: "Trips" };

export default async function TripsPage({ searchParams }: PageProps<"/trips">) {
  const user = await requirePagePermission("trip:read");
  const { status: rawStatus } = await searchParams;
  const status = isTripStatus(rawStatus) ? rawStatus : undefined;

  const [trips, counts, routes] = await Promise.all([
    listTrips({ status }),
    countTripsByStatus(),
    listRoutes(),
  ]);
  const canCreate = can(user.role, "trip:create");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Trips</h1>
          <p className="text-sm text-muted">
            {canCreate ? "Add trips and update their status." : "You have view-only access."}
          </p>
        </div>
        {canCreate && <AddTripDialog routes={routes} />}
      </div>
      <StatusFilter current={status} counts={counts} />
      <TripsTable trips={trips} canUpdateStatus={can(user.role, "trip:update-status")} />
    </div>
  );
}
