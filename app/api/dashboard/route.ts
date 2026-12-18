import { handle, parseOrThrow } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/dashboard/service";
import { dashboardQuerySchema } from "@/lib/trips/validation";

export function GET(request: Request) {
  return handle(async () => {
    await requirePermission(request, "dashboard:read");
    const filter = parseOrThrow(dashboardQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    return Response.json(await getDashboardData(filter));
  });
}
