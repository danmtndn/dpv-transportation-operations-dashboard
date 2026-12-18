"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { allowedNextStatuses } from "@/lib/trips/transitions";
import { STATUS_LABELS, isTripStatus, type TripStatus } from "@/lib/trips/types";
import { sendJson } from "./api";
import { StatusBadge } from "./status-badge";

/** Offers only the changes the rules allow; a final status (completed) shows as a badge. */
export function StatusSelect({ tripId, tripCode, status }: { tripId: string; tripCode: string; status: TripStatus }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();
  const next = allowedNextStatuses(value);

  if (next.length === 0 && !error) return <StatusBadge status={value} />;

  async function onChange(choice: string) {
    if (!isTripStatus(choice) || choice === value) return;
    const previous = value;
    setValue(choice);
    setSaving(true);
    setError(null);
    const result = await sendJson(`/api/trips/${tripId}/status`, "PATCH", { status: choice });
    setSaving(false);
    if (!result.ok) {
      setValue(previous);
      setError(result.error.message);
      if (result.error.code === "UNAUTHENTICATED" || result.error.code === "INVALID_TRANSITION") router.refresh();
      return;
    }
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
        className="h-8 rounded-md border border-border bg-surface px-2 text-sm text-text disabled:opacity-60"
      >
        {[value, ...next].map((option) => (
          <option key={option} value={option}>
            {option === value ? STATUS_LABELS[option] : `→ ${STATUS_LABELS[option]}`}
          </option>
        ))}
      </select>
      {error && (
        <span id={errorId} role="alert" className="max-w-48 whitespace-normal text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
