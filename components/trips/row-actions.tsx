"use client";

import { useRouter } from "next/navigation";
import { History, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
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
  const icon = "h-8 w-8 px-0";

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

  async function confirm(dialog: HTMLDialogElement | null) {
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/trips/${trip.id}`, "DELETE");
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      if (result.error.code === "UNAUTHENTICATED" || result.error.code === "NOT_FOUND") router.refresh();
      return;
    }
    dialog?.close();
    router.refresh();
  }

  return (
    <Modal title={`Delete ${trip.code}?`} titleId="delete-trip-title" onClose={onClose}>
      <p className="text-sm text-muted">
        {trip.route}, {trip.date}, driver {trip.driverName}. The trip disappears from the list, the dashboard and
        exports. The record and its history are kept for audit.
      </p>
      {error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
          Cancel
        </Button>
        <Button
          className="bg-danger text-white hover:bg-danger/90"
          disabled={pending}
          onClick={(event) => confirm(event.currentTarget.closest("dialog"))}
        >
          {pending ? "Deleting…" : "Delete trip"}
        </Button>
      </div>
    </Modal>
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
    <Modal title={`Status history · ${trip.code}`} titleId="trip-history-title" onClose={onClose} wide>
      {state.kind === "loading" && <p className="text-sm text-muted">Loading…</p>}
      {state.kind === "error" && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.message}
        </p>
      )}
      {state.kind === "ready" && (
        <ol className="divide-y divide-border rounded-md border border-border text-sm">
          {state.history.map((change) => (
            <li key={change.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2">
              <span className="font-medium">
                {change.fromStatus ? `${STATUS_LABELS[change.fromStatus]} → ` : "Created as "}
                {STATUS_LABELS[change.toStatus]}
              </span>
              <span className="text-muted">
                {changedAt.format(new Date(change.changedAt))} · {change.changedBy?.email ?? "unknown user"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
