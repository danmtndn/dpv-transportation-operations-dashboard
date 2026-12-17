import { describe, expect, it } from "vitest";
import { can, PERMISSIONS } from "@/lib/auth/permissions";

describe("permissions", () => {
  it("gives admins every permission", () => {
    for (const permission of PERMISSIONS) expect(can("admin", permission)).toBe(true);
  });

  it("lets viewers read but not write", () => {
    expect(can("viewer", "dashboard:read")).toBe(true);
    expect(can("viewer", "trip:read")).toBe(true);
    expect(can("viewer", "trip:create")).toBe(false);
    expect(can("viewer", "trip:update-status")).toBe(false);
  });

  it("fails closed for unknown or missing roles", () => {
    for (const role of [null, undefined, "", "user", "ADMIN"]) {
      for (const permission of PERMISSIONS) expect(can(role, permission)).toBe(false);
    }
  });
});
