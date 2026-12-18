import { ApiError, handle, parseOrThrow } from "@/lib/api/errors";
import { assertSameOrigin, readJson } from "@/lib/api/request";
import { requirePermission } from "@/lib/auth/session";
import { updateTripStatus } from "@/lib/trips/service";
import { STATUS_LABELS } from "@/lib/trips/types";
import { tripIdSchema, updateStatusSchema } from "@/lib/trips/validation";

const notFound = () => new ApiError(404, "NOT_FOUND", "Trip not found.");

export function PATCH(request: Request, context: RouteContext<"/api/trips/[id]/status">) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requirePermission(request, "trip:update-status");
    const { id } = await context.params;
    if (!tripIdSchema.safeParse(id).success) throw notFound();
    const { status } = parseOrThrow(updateStatusSchema, await readJson(request));

    const result = await updateTripStatus(id, status, user.id);
    if (result.ok) return Response.json({ trip: result.trip });
    if (result.reason === "not_found") throw notFound();

    const allowed = result.allowed.map((next) => STATUS_LABELS[next]);
    throw new ApiError(
      409,
      "INVALID_TRANSITION",
      allowed.length
        ? `A ${STATUS_LABELS[result.from].toLowerCase()} trip can only change to: ${allowed.join(", ")}.`
        : `A ${STATUS_LABELS[result.from].toLowerCase()} trip's status is final.`,
      { status: [`Cannot change from ${result.from} to ${status}.`] },
    );
  });
}
