"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { InputField, SelectField } from "@/components/ui/field";
import { Modal, ModalActions } from "@/components/ui/modal";
import { STATUS_LABELS, TRIP_STATUSES, type Trip } from "@/lib/trips/types";
import { sendJson } from "./api";

type FieldErrors = Record<string, string[]>;

function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function readForm(form: HTMLFormElement, includeStatus: boolean) {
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
    ...(includeStatus && { status: text("status") }),
  };
}

/** Add a trip (POST) or edit one (PATCH, status excluded: it has its own endpoint and history). */
export function TripFormDialog({
  routes,
  trip,
  onClose,
}: {
  routes: string[];
  trip?: Trip;
  onClose: () => void;
}) {
  const router = useRouter();
  const editing = Boolean(trip);
  const prefix = editing ? "edit-trip" : "new-trip";
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setErrors({});
    setFormError(null);
    const result = trip
      ? await sendJson(`/api/trips/${trip.id}`, "PATCH", readForm(form, false))
      : await sendJson("/api/trips", "POST", readForm(form, true));
    setPending(false);
    if (!result.ok) {
      setErrors(result.error.details ?? {});
      setFormError(result.error.message);
      if (result.error.code === "UNAUTHENTICATED" || result.error.code === "NOT_FOUND") router.refresh();
      return;
    }
    form.closest("dialog")?.close();
    router.refresh();
  }

  const field = (name: string) => ({ id: `${prefix}-${name}`, name, errors: errors[name] });
  const title = trip ? `Edit ${trip.code}` : "Add trip";

  return (
    <Modal
      title={title}
      titleId={`${prefix}-title`}
      description={editing ? "Change the status from the trips table, so every change is recorded in its history." : undefined}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField {...field("date")} label="Date" type="date" required data-autofocus defaultValue={trip?.date ?? todayIso()} />
          <InputField
            {...field("route")}
            label="Route"
            required
            maxLength={80}
            list={`${prefix}-route-options`}
            placeholder="Route A"
            defaultValue={trip?.route}
          />
          <datalist id={`${prefix}-route-options`}>
            {routes.map((route) => (
              <option key={route} value={route} />
            ))}
          </datalist>
          <InputField
            {...field("driverName")}
            label="Driver"
            required
            maxLength={120}
            autoComplete="off"
            defaultValue={trip?.driverName}
          />
          <InputField
            {...field("passengers")}
            label="Passengers"
            type="number"
            inputMode="numeric"
            min={0}
            max={500}
            step={1}
            required
            defaultValue={trip?.passengers}
          />
          <InputField
            {...field("revenue")}
            label="Revenue (USD)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            required
            defaultValue={trip?.revenue}
          />
          <InputField
            {...field("operatingCost")}
            label="Operating cost (USD)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            required
            defaultValue={trip?.operatingCost}
          />
          {!editing && (
            <SelectField {...field("status")} label="Status" defaultValue="scheduled" className="sm:col-span-2">
              {TRIP_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </SelectField>
          )}
        </div>

        {formError && (
          <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <ModalActions>
          <Button type="button" variant="secondary" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : trip ? "Save changes" : "Save trip"}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/** Header button + lazily mounted dialog for adding a trip. */
export function AddTripButton({ routes }: { routes: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Add trip</Button>
      {open && <TripFormDialog routes={routes} onClose={() => setOpen(false)} />}
    </>
  );
}
