"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { InputField, SelectField } from "@/components/ui/field";
import { STATUS_LABELS, TRIP_STATUSES } from "@/lib/trips/types";
import { sendJson } from "./api";

type FieldErrors = Record<string, string[]>;

function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "");
  const passengers = text("passengers").trim();
  return {
    date: text("date"),
    route: text("route"),
    driverName: text("driverName"),
    // Send what the user typed; the server decides. An empty or non-numeric
    // value is sent as-is so the API's error message is shown.
    passengers: passengers !== "" && Number.isFinite(Number(passengers)) ? Number(passengers) : passengers,
    revenue: text("revenue"),
    operatingCost: text("operatingCost"),
    status: text("status"),
  };
}

export function AddTripDialog({ routes }: { routes: string[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function open() {
    formRef.current?.reset();
    setErrors({});
    setFormError(null);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setFormError(null);
    const result = await sendJson("/api/trips", "POST", readForm(event.currentTarget));
    setPending(false);
    if (!result.ok) {
      setErrors(result.error.details ?? {});
      setFormError(result.error.message);
      if (result.error.code === "UNAUTHENTICATED") router.refresh();
      return;
    }
    close();
    router.refresh();
  }

  return (
    <>
      <Button onClick={open}>Add trip</Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="add-trip-title"
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-0 text-text shadow-xl"
      >
        <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="add-trip-title" className="text-lg font-semibold">
              Add trip
            </h2>
            <Button type="button" variant="ghost" onClick={close} aria-label="Close">
              ✕
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InputField id="date" label="Date" type="date" required defaultValue={todayIso()} errors={errors.date} />
            <InputField
              id="route"
              label="Route"
              required
              maxLength={80}
              list="route-options"
              placeholder="Route A"
              errors={errors.route}
            />
            <datalist id="route-options">
              {routes.map((route) => (
                <option key={route} value={route} />
              ))}
            </datalist>
            <InputField
              id="driverName"
              label="Driver"
              required
              maxLength={120}
              autoComplete="off"
              errors={errors.driverName}
              className="sm:col-span-2"
            />
            <InputField
              id="passengers"
              label="Passengers"
              type="number"
              inputMode="numeric"
              min={0}
              max={500}
              step={1}
              required
              errors={errors.passengers}
            />
            <SelectField id="status" label="Status" defaultValue="scheduled" errors={errors.status}>
              {TRIP_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </SelectField>
            <InputField
              id="revenue"
              label="Revenue (USD)"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              errors={errors.revenue}
            />
            <InputField
              id="operatingCost"
              label="Operating cost (USD)"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              errors={errors.operatingCost}
            />
          </div>

          {formError && (
            <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save trip"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
