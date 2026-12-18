import { ApiError, handle, parseOrThrow } from "@/lib/api/errors";
import { assertSameOrigin, readJson } from "@/lib/api/request";
import { requirePermission } from "@/lib/auth/session";
import { updateTripStatus } from "@/lib/trips/service";
import { tripIdSchema, updateStatusSchema } from "@/lib/trips/validation";

const notFound = () => new ApiError(404, "NOT_FOUND", "Trip not found.");

export function PATCH(request: Request, context: RouteContext<"/api/trips/[id]/status">) {
  return handle(async () => {
    assertSameOrigin(request);
    await requirePermission(request, "trip:update-status");
    const { id } = await context.params;
    if (!tripIdSchema.safeParse(id).success) throw notFound();
    const { status } = parseOrThrow(updateStatusSchema, await readJson(request));
    const trip = await updateTripStatus(id, status);
    if (!trip) throw notFound();
    return Response.json({ trip });
  });
}
