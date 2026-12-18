import { ApiError, handle, parseOrThrow } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/session";
import { tripsToCsv } from "@/lib/trips/csv";
import { MAX_EXPORT_ROWS, listTripsForExport } from "@/lib/trips/service";
import { exportTripsQuerySchema } from "@/lib/trips/validation";

export function GET(request: Request) {
  return handle(async () => {
    await requirePermission(request, "trip:read");
    const query = parseOrThrow(exportTripsQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    const rows = await listTripsForExport(query);
    if (!rows) {
      throw new ApiError(400, "VALIDATION_ERROR", `More than ${MAX_EXPORT_ROWS.toLocaleString("en-US")} trips match. Narrow the filters and try again.`);
    }
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(tripsToCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="trips-${stamp}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}
