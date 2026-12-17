import { beforeAll, describe, expect, it } from "vitest";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { ADMIN, BASE_URL, VIEWER, resetDatabase, signIn } from "./support/helpers";

beforeAll(resetDatabase);

describe("authentication", () => {
  it("signs in the seeded admin and viewer", async () => {
    for (const account of [ADMIN, VIEWER]) {
      const result = await signIn(account);
      expect(result.status).toBe(200);
      expect(result.cookie).toContain("session_token");
    }
  });

  it("rejects a wrong password", async () => {
    const result = await signIn({ email: ADMIN.email, password: "wrong-password" });
    expect(result.status).toBe(401);
    expect(result.cookie).toBe("");
  });

  it("does not allow public sign-up", async () => {
    const response = await authPost(
      new Request(`${BASE_URL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE_URL },
        body: JSON.stringify({ email: "intruder@example.test", password: "password123", name: "X" }),
      }),
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect((await signIn({ email: "intruder@example.test", password: "password123" })).status).toBe(401);
  });
});
