import { describe, expect, it } from "vitest";
import { textCell, tripsToCsv } from "@/lib/trips/csv";
import { tripsExportHref, tripsHref } from "@/lib/trips/query-string";
import { STATUS_TRANSITIONS, allowedNextStatuses, canTransition } from "@/lib/trips/transitions";
import { TRIP_STATUSES, type Trip } from "@/lib/trips/types";
import { can } from "@/lib/auth/permissions";
import { assertSafeSeedPasswords } from "../scripts/lib/seed";

describe("status transitions", () => {
  it("allows exactly the documented changes", () => {
    const allowed = TRIP_STATUSES.flatMap((from) =>
      TRIP_STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}->${to}`),
    );
    expect(allowed.sort()).toEqual(["cancelled->scheduled", "scheduled->cancelled", "scheduled->completed"]);
  });

  it("never allows a no-op change and treats completed as final", () => {
    for (const status of TRIP_STATUSES) expect(canTransition(status, status)).toBe(false);
    expect(allowedNextStatuses("completed")).toEqual([]);
  });

  it("covers every status", () => {
    expect(Object.keys(STATUS_TRANSITIONS).sort()).toEqual([...TRIP_STATUSES].sort());
  });
});

describe("permissions for edit and delete", () => {
  it("are admin-only", () => {
    for (const permission of ["trip:update", "trip:delete"] as const) {
      expect(can("admin", permission)).toBe(true);
      expect(can("viewer", permission)).toBe(false);
      expect(can(null, permission)).toBe(false);
    }
  });
});

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: "00000000-0000-4000-8000-000000000001",
  code: "TRP-0001",
  date: "2026-12-01",
  route: "Route A",
  driverName: "Mara Quill",
  passengers: 12,
  revenue: "100.00",
  operatingCost: "140.50",
  status: "completed",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...overrides,
});

describe("CSV export", () => {
  it("has a BOM, a header row, CRLF lines and a computed profit", () => {
    const csv = tripsToCsv([trip()]);
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe(
      '"Trip ID","Date","Route","Driver","Passengers","Revenue (USD)","Operating cost (USD)","Profit (USD)","Status"',
    );
    expect(lines[1]).toBe('"TRP-0001","2026-12-01","Route A","Mara Quill","12","100.00","140.50","-40.50","Completed"');
    expect(lines.at(-1)).toBe("");
  });

  it("escapes quotes, commas and line breaks", () => {
    const line = tripsToCsv([trip({ driverName: 'Ann "Ace", O\'Neil\nJr' })]).split("\r\n")[1];
    expect(line).toContain('"Ann ""Ace"", O\'Neil\nJr"');
  });

  it.each(["=HYPERLINK(\"http://evil\")", "+1+1", "-2+3", "@SUM(A1)", "\tcmd", "\rx"])(
    "neutralises a formula in free text: %j",
    (payload) => {
      expect(textCell(payload).startsWith(`"'`)).toBe(true);
      expect(tripsToCsv([trip({ route: payload })])).toContain(`"'${payload.replaceAll('"', '""')}"`);
    },
  );

  it("leaves negative profit numbers usable", () => {
    expect(tripsToCsv([trip()])).toContain('"-40.50"');
    expect(tripsToCsv([trip()])).not.toContain("'-40.50");
  });

  it("exports just the header for no trips", () => {
    expect(tripsToCsv([]).slice(1).split("\r\n").filter(Boolean)).toHaveLength(1);
  });
});

describe("trips URLs", () => {
  it("leaves defaults out and keeps the rest", () => {
    expect(tripsHref({ sort: "date", order: "desc", page: 1 })).toBe("/trips");
    expect(tripsHref({ status: "completed", sort: "revenue", order: "asc", page: 3 })).toBe(
      "/trips?status=completed&sort=revenue&order=asc&page=3",
    );
  });

  it("builds the export link without the page", () => {
    expect(tripsExportHref({ status: "scheduled", sort: "profit", order: "desc", page: 4 })).toBe(
      "/api/trips/export?status=scheduled&sort=profit",
    );
  });
});

describe("seed password guard", () => {
  const remote = "postgresql://u:p@aws-0-eu.pooler.supabase.com:6543/postgres";
  it("allows the example passwords only on a local database", () => {
    expect(() => assertSafeSeedPasswords("postgres://postgres:postgres@localhost:54329/dpv", ["AdminDemo-2026"])).not.toThrow();
    expect(() => assertSafeSeedPasswords(remote, ["AdminDemo-2026"])).toThrow(/example passwords/);
    expect(() => assertSafeSeedPasswords(remote, ["short-pass"])).toThrow();
    expect(() => assertSafeSeedPasswords("not a url", ["AdminDemo-2026"])).toThrow();
    expect(() => assertSafeSeedPasswords(remote, ["a-unique-long-passphrase"])).not.toThrow();
  });
});
