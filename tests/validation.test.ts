import { describe, expect, it } from "vitest";
import { toFieldErrors } from "@/lib/api/errors";
import {
  createTripSchema,
  dashboardQuerySchema,
  listTripsQuerySchema,
  updateStatusSchema,
  updateTripSchema,
} from "@/lib/trips/validation";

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
  const defaults = { sort: "date", order: "desc", page: 1, pageSize: 20 };

  it("fills in sort, order and paging defaults", () => {
    expect(listTripsQuerySchema.parse({})).toEqual(defaults);
    expect(listTripsQuerySchema.parse({ status: "completed" })).toEqual({ ...defaults, status: "completed" });
  });

  it("treats blank values from HTML forms as not set", () => {
    expect(listTripsQuerySchema.parse({ status: "", route: "", from: "", to: "", page: "" })).toEqual(defaults);
  });

  it("parses paging and sorting", () => {
    expect(listTripsQuerySchema.parse({ page: "3", pageSize: "50", sort: "profit", order: "asc" })).toMatchObject({
      page: 3,
      pageSize: 50,
      sort: "profit",
      order: "asc",
    });
  });

  it.each([
    [{ status: "all" }, "status"],
    [{ page: "0" }, "page"],
    [{ page: "-1" }, "page"],
    [{ page: "1.5" }, "page"],
    [{ page: "abc" }, "page"],
    [{ pageSize: "101" }, "pageSize"],
    [{ sort: "password" }, "sort"],
    [{ order: "sideways" }, "order"],
    [{ from: "2026-02-30" }, "from"],
    [{ from: "2026-12-10", to: "2026-12-01" }, "to"],
    [{ limit: "5" }, "_form"],
  ])("rejects %j", (query, field) => {
    const result = listTripsQuerySchema.safeParse(query);
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(toFieldErrors(result.error))).toContain(field === "_form" ? "limit" : field);
  });
});

describe("updateTripSchema", () => {
  it("accepts any subset of the editable fields and normalises money", () => {
    expect(updateTripSchema.parse({ revenue: 12.5 })).toEqual({ revenue: "12.50" });
    expect(updateTripSchema.parse({ route: "  Route Z  ", passengers: 3 })).toEqual({ route: "Route Z", passengers: 3 });
  });

  it("rejects an empty edit", () => {
    const result = updateTripSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) expect(toFieldErrors(result.error)._form).toEqual(["Provide at least one field to change."]);
  });

  it("points status changes to the status endpoint", () => {
    const result = updateTripSchema.safeParse({ status: "completed" });
    expect(result.success).toBe(false);
    if (!result.success) expect(toFieldErrors(result.error).status[0]).toMatch(/PATCH \/api\/trips\/:id\/status/);
  });

  it("applies the same rules as create", () => {
    const result = updateTripSchema.safeParse({ revenue: -1, passengers: 501, driverName: " ", id: "x" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(toFieldErrors(result.error)).toMatchObject({
        revenue: ["Revenue cannot be negative."],
        passengers: ["Passengers must be 500 or fewer."],
        driverName: ["Driver name is required."],
        id: ["Unknown field."],
      });
    }
  });
});

describe("dashboardQuerySchema", () => {
  it("accepts route and date range, blank meaning all", () => {
    expect(dashboardQuerySchema.parse({ route: "", from: "", to: "" })).toEqual({});
    expect(dashboardQuerySchema.parse({ route: "Route A", from: "2026-12-01", to: "2026-12-01" })).toEqual({
      route: "Route A",
      from: "2026-12-01",
      to: "2026-12-01",
    });
  });

  it("rejects a reversed range and unknown keys", () => {
    expect(dashboardQuerySchema.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse({ status: "completed" }).success).toBe(false);
  });
});
