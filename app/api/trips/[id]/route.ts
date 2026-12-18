import { ApiError, handle, parseOrThrow } from "@/lib/api/errors";
import { assertSameOrigin, readJson } from "@/lib/api/request";
import { requirePermission } from "@/lib/auth/session";
import { deleteTrip, getTrip, updateTrip } from "@/lib/trips/service";
import { tripIdSchema, updateTripSchema } from "@/lib/trips/validation";

type Context = RouteContext<"/api/trips/[id]">;

const notFound = () => new ApiError(404, "NOT_FOUND", "Trip not found.");

async function tripId(context: Context): Promise<string> {
  const { id } = await context.params;
  if (!tripIdSchema.safeParse(id).success) throw notFound();
  return id;
}

export function GET(request: Request, context: Context) {
  return handle(async () => {
    await requirePermission(request, "trip:read");
    const trip = await getTrip(await tripId(context));
    if (!trip) throw notFound();
    return Response.json({ trip });
  });
}

export function PATCH(request: Request, context: Context) {
  return handle(async () => {
    assertSameOrigin(request);
    await requirePermission(request, "trip:update");
    const id = await tripId(context);
    const input = parseOrThrow(updateTripSchema, await readJson(request));
    const trip = await updateTrip(id, input);
    if (!trip) throw notFound();
    return Response.json({ trip });
  });
}

export function DELETE(request: Request, context: Context) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requirePermission(request, "trip:delete");
    if (!(await deleteTrip(await tripId(context), user.id))) throw notFound();
    return new Response(null, { status: 204 });
  });
}
