"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { STATUS_LABELS, TRIP_STATUSES, isTripStatus, type TripStatus } from "@/lib/trips/types";
import { sendJson } from "./api";

export function StatusSelect({ tripId, tripCode, status }: { tripId: string; tripCode: string; status: TripStatus }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();

  async function onChange(next: string) {
    if (!isTripStatus(next) || next === value) return;
    const previous = value;
    setValue(next);
    setSaving(true);
    setError(null);
    const result = await sendJson(`/api/trips/${tripId}/status`, "PATCH", { status: next });
    setSaving(false);
    if (!result.ok) {
      setValue(previous);
      setError(result.error.message);
      if (result.error.code === "UNAUTHENTICATED") router.refresh();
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
        className="h-8 rounded-md border border-border bg-surface px-2 text-sm disabled:opacity-60"
      >
        {TRIP_STATUSES.map((option) => (
          <option key={option} value={option}>
            {STATUS_LABELS[option]}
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
