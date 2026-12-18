import Link from "next/link";
import { tripsHref, type TripsView } from "@/lib/trips/query-string";
import type { Pagination as PaginationInfo } from "@/lib/trips/types";
import { cn } from "@/lib/utils";

const button =
  "inline-flex h-9 items-center rounded-md border border-border bg-surface px-3 text-sm font-medium transition-colors hover:border-accent hover:text-accent";

export function Pagination({ pagination, view }: { pagination: PaginationInfo; view: TripsView }) {
  const { page, pageSize, total, totalPages } = pagination;
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav aria-label="Trips pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted" aria-live="polite">
        Showing <span className="font-medium text-text">{first}–{last}</span> of{" "}
        <span className="font-medium text-text">{total}</span> trips · page {page} of {totalPages}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={tripsHref({ ...view, page: page - 1 })} className={button} rel="prev">
            ← Previous
          </Link>
        ) : (
          <span aria-disabled className={cn(button, "pointer-events-none opacity-40")}>← Previous</span>
        )}
        {page < totalPages ? (
          <Link href={tripsHref({ ...view, page: page + 1 })} className={button} rel="next">
            Next →
          </Link>
        ) : (
          <span aria-disabled className={cn(button, "pointer-events-none opacity-40")}>Next →</span>
        )}
      </div>
    </nav>
  );
}
