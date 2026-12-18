import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { loginThrottle } from "@/lib/db/schema";

// Per-account brute-force protection. Better Auth's own limiter is per IP, and
// an attacker can rotate IPs (or spoof X-Forwarded-For when the app is not
// behind a proxy that overwrites it). Counting per email closes that gap.
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_MINUTES = 15;

export function throttleKey(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const normalized = email.trim().toLowerCase();
  return normalized ? normalized.slice(0, 320) : null;
}

/**
 * Counts one sign-in attempt for `key` and returns whether it may proceed.
 * The upsert is atomic, so parallel guesses are all counted.
 */
export async function registerLoginAttempt(key: string): Promise<{ allowed: boolean }> {
  const window = sql.raw(`interval '${LOGIN_WINDOW_MINUTES} minutes'`);
  const expired = sql`${loginThrottle.windowStartedAt} < now() - ${window}`;
  const [row] = await getDb()
    .insert(loginThrottle)
    .values({ key, attempts: 1 })
    .onConflictDoUpdate({
      target: loginThrottle.key,
      set: {
        attempts: sql`case when ${expired} then 1 else ${loginThrottle.attempts} + 1 end`,
        windowStartedAt: sql`case when ${expired} then now() else ${loginThrottle.windowStartedAt} end`,
      },
    })
    .returning({ attempts: loginThrottle.attempts });

  if (Math.random() < 0.01) {
    await getDb().delete(loginThrottle).where(sql`${loginThrottle.windowStartedAt} < now() - interval '1 day'`);
  }
  return { allowed: row.attempts <= LOGIN_MAX_ATTEMPTS };
}

/** A successful sign-in clears the account's counter. */
export async function clearLoginAttempts(key: string): Promise<void> {
  await getDb().delete(loginThrottle).where(sql`${loginThrottle.key} = ${key}`);
}
