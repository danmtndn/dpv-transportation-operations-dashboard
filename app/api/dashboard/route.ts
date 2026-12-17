import { handle } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/dashboard/service";

export function GET(request: Request) {
  return handle(async () => {
    await requirePermission(request, "dashboard:read");
    return Response.json(await getDashboardData());
  });
}
