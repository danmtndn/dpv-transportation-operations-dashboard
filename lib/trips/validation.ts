import { z } from "zod";
import { TRIP_STATUSES } from "./types";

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

export const listTripsQuerySchema = z.strictObject({
  status: tripStatusSchema.optional(),
});

export const tripIdSchema = z.uuid();
