import { ApiError, handle } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/session";
import { listStatusHistory } from "@/lib/trips/service";
import { tripIdSchema } from "@/lib/trips/validation";

export function GET(request: Request, context: RouteContext<"/api/trips/[id]/history">) {
  return handle(async () => {
    await requirePermission(request, "trip:read");
    const { id } = await context.params;
    const history = tripIdSchema.safeParse(id).success ? await listStatusHistory(id) : null;
    if (!history) throw new ApiError(404, "NOT_FOUND", "Trip not found.");
    return Response.json({ history });
  });
}
