import { handle, parseOrThrow } from "@/lib/api/errors";
import { assertSameOrigin, readJson } from "@/lib/api/request";
import { requirePermission } from "@/lib/auth/session";
import { createTrip, listTrips } from "@/lib/trips/service";
import { createTripSchema, listTripsQuerySchema } from "@/lib/trips/validation";

export function GET(request: Request) {
  return handle(async () => {
    await requirePermission(request, "trip:read");
    const query = Object.fromEntries(new URL(request.url).searchParams);
    const filter = parseOrThrow(listTripsQuerySchema, query);
    return Response.json({ trips: await listTrips(filter) });
  });
}

export function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requirePermission(request, "trip:create");
    const input = parseOrThrow(createTripSchema, await readJson(request));
    return Response.json({ trip: await createTrip(input, user.id) }, { status: 201 });
  });
}
