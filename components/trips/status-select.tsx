"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/ui/modal";
import { allowedNextStatuses } from "@/lib/trips/transitions";
import { STATUS_LABELS, isTripStatus, type TripStatus } from "@/lib/trips/types";
import { sendJson } from "./api";
import { StatusBadge } from "./status-badge";

/**
 * Offers only the changes the rules allow; a final status (completed) shows
 * as a badge. Moving to completed can't be undone, so it asks first.
 */
export function StatusSelect({ tripId, tripCode, status }: { tripId: string; tripCode: string; status: TripStatus }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [, startTransition] = useTransition();
  const next = allowedNextStatuses(value);

  if (next.length === 0 && !error) return <StatusBadge status={value} />;

  function onChange(choice: string) {
    if (!isTripStatus(choice) || choice === value) return;
    if (choice === "completed") {
      setError(null);
      setConfirming(true);
      return;
    }
    void save(choice);
  }

  async function save(choice: TripStatus) {
    const previous = value;
    // A completed trip renders as a badge, so wait for the server before showing it.
    if (choice !== "completed") setValue(choice);
    setSaving(true);
    setError(null);
    const result = await sendJson(`/api/trips/${tripId}/status`, "PATCH", { status: choice });
    setSaving(false);
    if (!result.ok) {
      setValue(previous);
      setError(result.error.message); // shown in the dialog if it is open, else under the select
      if (result.error.code === "UNAUTHENTICATED" || result.error.code === "INVALID_TRANSITION") router.refresh();
      return;
    }
    setValue(choice);
    setConfirming(false);
    startTransition(() => router.refresh());
  }

  const errorId = `status-error-${tripId}`;
  return (
    <div className="flex flex-col gap-1">
      <select
        aria-label={`Status for ${tripCode}`}
        aria-describedby={error ? errorId : undefined}
        value={value}
        disabled={saving}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full max-w-40 rounded-md border border-border bg-surface px-2 text-sm text-text disabled:opacity-60"
      >
        {[value, ...next].map((option) => (
          <option key={option} value={option}>
            {option === value ? STATUS_LABELS[option] : `→ ${STATUS_LABELS[option]}`}
          </option>
        ))}
      </select>
      {error && !confirming && (
        <span id={errorId} role="alert" className="max-w-48 whitespace-normal text-xs text-danger">
          {error}
        </span>
      )}
      {confirming && (
        <ConfirmDialog
          title={`Mark ${tripCode} as completed?`}
          titleId={`complete-${tripId}-title`}
          description="Completed is final: the status can't be changed again, and the trip's revenue and cost start counting on the dashboard."
          confirmLabel="Mark completed"
          pendingLabel="Saving…"
          pending={saving}
          error={error}
          onConfirm={() => save("completed")}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
