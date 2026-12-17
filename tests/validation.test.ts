import { describe, expect, it } from "vitest";
import { toFieldErrors } from "@/lib/api/errors";
import { createTripSchema, listTripsQuerySchema, updateStatusSchema } from "@/lib/trips/validation";

const valid = {
  date: "2026-12-20",
  route: "Route A",
  driverName: "Mara Quill",
  passengers: 30,
  revenue: 900,
  operatingCost: "410.5",
};

function errorsFor(input: unknown) {
  const result = createTripSchema.safeParse(input);
  return result.success ? {} : toFieldErrors(result.error);
}

describe("createTripSchema", () => {
  it("accepts a valid trip and normalizes money to 2-decimal strings", () => {
    const parsed = createTripSchema.parse(valid);
    expect(parsed).toMatchObject({ revenue: "900.00", operatingCost: "410.50", status: "scheduled" });
  });

  it("trims text fields", () => {
    const parsed = createTripSchema.parse({ ...valid, route: "  Route B ", driverName: " Oren Pike " });
    expect(parsed.route).toBe("Route B");
    expect(parsed.driverName).toBe("Oren Pike");
  });

  it.each([
    [{ revenue: -1 }, "revenue", "Revenue cannot be negative."],
    [{ revenue: "-0.01" }, "revenue", "Revenue cannot be negative."],
    [{ operatingCost: -50 }, "operatingCost", "Operating cost cannot be negative."],
    [{ revenue: "12.345" }, "revenue", "Revenue must be a dollar amount with at most 2 decimal places."],
    [{ revenue: "abc" }, "revenue", "Revenue must be a dollar amount with at most 2 decimal places."],
    [{ revenue: "" }, "revenue", "Revenue is required."],
    [{ passengers: 2.5 }, "passengers", "Passengers must be a whole number."],
    [{ passengers: -3 }, "passengers", "Passengers cannot be negative."],
    [{ passengers: "12" }, "passengers", "Passengers must be a number."],
    [{ status: "delayed" }, "status", "Status must be one of: scheduled, completed, cancelled."],
    [{ date: "2026-02-30" }, "date", "Date must be a real calendar date in YYYY-MM-DD format."],
    [{ date: "12/20/2026" }, "date", "Date must be a real calendar date in YYYY-MM-DD format."],
    [{ date: "1999-12-31" }, "date", "Date must be between the years 2000 and 2100."],
    [{ route: "   " }, "route", "Route is required."],
    [{ driverName: "x".repeat(121) }, "driverName", "Driver name must be 120 characters or fewer."],
  ])("rejects %j", (patch, field, message) => {
    expect(errorsFor({ ...valid, ...patch })[field]).toContain(message);
  });

  it("reports every missing required field", () => {
    const details = errorsFor({});
    expect(Object.keys(details).sort()).toEqual(
      ["date", "driverName", "operatingCost", "passengers", "revenue", "route"].sort(),
    );
    expect(details.revenue).toContain("Revenue is required.");
  });

  it("rejects unknown fields", () => {
    expect(errorsFor({ ...valid, id: "x", createdBy: "me" })).toEqual({
      id: ["Unknown field."],
      createdBy: ["Unknown field."],
    });
  });
});

describe("updateStatusSchema", () => {
  it("accepts the three statuses only", () => {
    for (const status of ["scheduled", "completed", "cancelled"]) {
      expect(updateStatusSchema.safeParse({ status }).success).toBe(true);
    }
    expect(updateStatusSchema.safeParse({ status: "Completed" }).success).toBe(false);
    expect(updateStatusSchema.safeParse({}).success).toBe(false);
  });
});

describe("listTripsQuerySchema", () => {
  it("allows an optional status and nothing else", () => {
    expect(listTripsQuerySchema.parse({})).toEqual({});
    expect(listTripsQuerySchema.parse({ status: "completed" })).toEqual({ status: "completed" });
    expect(listTripsQuerySchema.safeParse({ status: "all" }).success).toBe(false);
    expect(listTripsQuerySchema.safeParse({ sort: "date" }).success).toBe(false);
  });
});
