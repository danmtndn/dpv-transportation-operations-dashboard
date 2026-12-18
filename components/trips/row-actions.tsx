"use client";

import { useRouter } from "next/navigation";
import { History, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { formatDate, formatUsd } from "@/lib/format";
import { STATUS_LABELS, type Trip, type TripStatusChange } from "@/lib/trips/types";
import { sendJson } from "./api";
import { TripFormDialog } from "./trip-form-dialog";

type Open = null | "edit" | "delete" | "history";

const changedAt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

export function RowActions({
  trip,
  routes,
  canEdit,
  canDelete,
}: {
  trip: Trip;
  routes: string[];
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const icon = "h-10 w-10 px-0";

  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" className={icon} onClick={() => setOpen("history")} aria-label={`History for ${trip.code}`} title="Status history">
        <History className="size-4" aria-hidden />
      </Button>
      {canEdit && (
        <Button variant="ghost" className={icon} onClick={() => setOpen("edit")} aria-label={`Edit ${trip.code}`} title="Edit trip">
          <Pencil className="size-4" aria-hidden />
        </Button>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          className={`${icon} text-danger hover:text-danger`}
          onClick={() => setOpen("delete")}
          aria-label={`Delete ${trip.code}`}
          title="Delete trip"
        >
          <Trash2 className="size-4" aria-hidden />
        </Button>
      )}
      {open === "edit" && <TripFormDialog routes={routes} trip={trip} onClose={close} />}
      {open === "delete" && <DeleteDialog trip={trip} onClose={close} />}
      {open === "history" && <HistoryDialog trip={trip} onClose={close} />}
    </div>
  );
}

function DeleteDialog({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/trips/${trip.id}`, "DELETE");
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      if (result.error.code === "UNAUTHENTICATED" || result.error.code === "NOT_FOUND") router.refresh();
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <ConfirmDialog
      title={`Delete ${trip.code}?`}
      titleId="delete-trip-title"
      description="It disappears from the trips list, the dashboard and exports. The record and its status history are kept."
      details={[
        { label: "Date", value: formatDate(trip.date) },
        { label: "Route", value: trip.route },
        { label: "Driver", value: trip.driverName },
        { label: "Revenue", value: formatUsd(trip.revenue) },
      ]}
      confirmLabel="Delete trip"
      pendingLabel="Deleting…"
      tone="danger"
      pending={pending}
      error={error}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}

function HistoryDialog({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [state, setState] = useState<
    { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; history: TripStatusChange[] }
  >({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/trips/${trip.id}/history`)
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (cancelled) return;
        if (!response.ok) {
          setState({ kind: "error", message: body?.error?.message ?? `Request failed (${response.status}).` });
          return;
        }
        setState({ kind: "ready", history: body.history });
      })
      .catch(() => !cancelled && setState({ kind: "error", message: "Network error. Check your connection." }));
    return () => {
      cancelled = true;
    };
  }, [trip.id]);

  return (
    <Modal
      title={`${trip.code} status history`}
      titleId="trip-history-title"
      description={`${trip.route} · ${formatDate(trip.date)} · ${trip.driverName}`}
      onClose={onClose}
      wide
    >
      {state.kind === "loading" && <p className="text-sm text-muted">Loading…</p>}
      {state.kind === "error" && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.message}
        </p>
      )}
      {state.kind === "ready" && (
        <ol className="space-y-0 text-sm">
          {state.history.map((change, index) => (
            <li key={change.id} className="relative flex gap-3 pb-4 last:pb-0">
              {index < state.history.length - 1 && (
                <span aria-hidden className="absolute left-[5px] top-4 bottom-0 w-px bg-border" />
              )}
              <span aria-hidden className="mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-accent bg-surface" />
              <div className="min-w-0">
                <p className="font-medium">
                  {change.fromStatus ? `${STATUS_LABELS[change.fromStatus]} → ${STATUS_LABELS[change.toStatus]}` : `Created as ${STATUS_LABELS[change.toStatus]}`}
                </p>
                <p className="text-muted">
                  <time dateTime={change.changedAt}>{changedAt.format(new Date(change.changedAt))}</time> by{" "}
                  <span className="break-all">{change.changedBy?.email ?? "an unknown user"}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
