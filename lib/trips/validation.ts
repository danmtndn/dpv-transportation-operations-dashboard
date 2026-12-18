import { z } from "zod";
import { TRIP_SORT_FIELDS, TRIP_STATUSES } from "./types";

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const required = (label: string, kind: string) => (issue: { input: unknown }) =>
  issue.input === undefined || issue.input === null
    ? `${label} is required.`
    : `${label} must be ${kind}.`;

function money(label: string) {
  return z
    .union([z.number(), z.string()], { error: required(label, "a number") })
    .transform((value, ctx) => {
      const text = typeof value === "number" ? String(value) : value.trim();
      if (text === "") {
        ctx.addIssue({ code: "custom", message: `${label} is required.` });
        return z.NEVER;
      }
      if (text.startsWith("-")) {
        ctx.addIssue({ code: "custom", message: `${label} cannot be negative.` });
        return z.NEVER;
      }
      if (!MONEY_PATTERN.test(text)) {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be a dollar amount with at most 2 decimal places.`,
        });
        return z.NEVER;
      }
      const [whole, cents = ""] = text.split(".");
      return `${BigInt(whole)}.${cents.padEnd(2, "0")}`;
    });
}

function trimmedText(label: string, max: number) {
  return z
    .string({ error: required(label, "text") })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);
}

export const tripStatusSchema = z.enum(TRIP_STATUSES, {
  error: (issue) =>
    issue.input === undefined
      ? "Status is required."
      : `Status must be one of: ${TRIP_STATUSES.join(", ")}.`,
});

export const tripDateSchema = z
  .string({ error: required("Date", "a date in YYYY-MM-DD format") })
  .trim()
  .refine((value) => {
    const match = DATE_PATTERN.exec(value);
    if (!match) return false;
    const [year, month, day] = match.slice(1).map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, "Date must be a real calendar date in YYYY-MM-DD format.")
  .refine((value) => {
    const year = Number(value.slice(0, 4));
    return year >= 2000 && year <= 2100;
  }, "Date must be between the years 2000 and 2100.");

export const createTripSchema = z.strictObject({
  date: tripDateSchema,
  route: trimmedText("Route", 80),
  driverName: trimmedText("Driver name", 120),
  passengers: z
    .number({ error: required("Passengers", "a number") })
    .int("Passengers must be a whole number.")
    .min(0, "Passengers cannot be negative.")
    .max(500, "Passengers must be 500 or fewer."),
  revenue: money("Revenue"),
  operatingCost: money("Operating cost"),
  status: tripStatusSchema.default("scheduled"),
});

export type CreateTripInput = z.output<typeof createTripSchema>;

export const updateStatusSchema = z.strictObject({
  status: tripStatusSchema,
});

/** Edit: any subset of the trip's fields. Status has its own endpoint so every change is recorded in the history. */
export const updateTripSchema = z
  .strictObject({
    date: tripDateSchema.optional(),
    route: trimmedText("Route", 80).optional(),
    driverName: trimmedText("Driver name", 120).optional(),
    passengers: createTripSchema.shape.passengers.optional(),
    revenue: money("Revenue").optional(),
    operatingCost: money("Operating cost").optional(),
    status: z
      .never({ error: "Change the status with PATCH /api/trips/:id/status so the change is recorded." })
      .optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to change.",
  });

export type UpdateTripInput = Omit<z.output<typeof updateTripSchema>, "status">;

// ── Query strings. HTML GET forms send empty strings for blank fields, so "" means "not set".

const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);

function positiveInt(label: string, max: number) {
  return z
    .string()
    .regex(/^\d+$/, `${label} must be a whole number.`)
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(1, `${label} must be at least 1.`)
        .max(max, `${label} must be ${max} or less.`),
    );
}

const routeFilter = z.preprocess(blankToUndefined, trimmedText("Route", 80).optional());
const fromFilter = z.preprocess(blankToUndefined, tripDateSchema.optional());
const toFilter = z.preprocess(blankToUndefined, tripDateSchema.optional());

const dateRangeIsOrdered = (value: { from?: string; to?: string }) =>
  !value.from || !value.to || value.from <= value.to;
const dateRangeMessage = { message: "End date must be on or after the start date.", path: ["to"] };

const tripFilterFields = {
  status: z.preprocess(blankToUndefined, tripStatusSchema.optional()),
  route: routeFilter,
  from: fromFilter,
  to: toFilter,
  sort: z.preprocess(
    blankToUndefined,
    z
      .enum(TRIP_SORT_FIELDS, { error: `Sort must be one of: ${TRIP_SORT_FIELDS.join(", ")}.` })
      .default("date"),
  ),
  order: z.preprocess(
    blankToUndefined,
    z.enum(["asc", "desc"], { error: "Order must be asc or desc." }).default("desc"),
  ),
};

export const MAX_PAGE_SIZE = 100;

export const listTripsQuerySchema = z
  .strictObject({
    ...tripFilterFields,
    page: z.preprocess(blankToUndefined, positiveInt("Page", 100_000).default(1)),
    pageSize: z.preprocess(blankToUndefined, positiveInt("Page size", MAX_PAGE_SIZE).default(20)),
  })
  .refine(dateRangeIsOrdered, dateRangeMessage);

export type ListTripsQuery = z.output<typeof listTripsQuerySchema>;

export const exportTripsQuerySchema = z
  .strictObject(tripFilterFields)
  .refine(dateRangeIsOrdered, dateRangeMessage);

export type ExportTripsQuery = z.output<typeof exportTripsQuerySchema>;

export const dashboardQuerySchema = z
  .strictObject({ route: routeFilter, from: fromFilter, to: toFilter })
  .refine(dateRangeIsOrdered, dateRangeMessage);

export type DashboardFilter = z.output<typeof dashboardQuerySchema>;

export const tripIdSchema = z.uuid();
