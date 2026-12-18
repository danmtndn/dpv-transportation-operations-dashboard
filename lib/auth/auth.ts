import "server-only";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { defaultStatements } from "better-auth/plugins/admin/access";
import { createAccessControl } from "better-auth/plugins/access";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { appBaseUrl, assertUsableSecret } from "./base-url";
import { clearLoginAttempts, registerLoginAttempt, throttleKey } from "./login-throttle";

// The admin plugin supplies the `role` column, ban checks and role validation.
// Its user-management endpoints (list/create users, set role or password,
// impersonate, ban, delete, revoke sessions) are unused by this app, so no
// role is granted them: a stolen Admin session cannot take over other
// accounts. App permissions live in ./permissions.ts.
const ac = createAccessControl(defaultStatements);
const authRoles = {
  admin: ac.newRole({ user: [], session: [] }),
  viewer: ac.newRole({ user: [], session: [] }),
};

const SIGN_IN_PATH = "/sign-in/email";

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  assertUsableSecret(secret);
  return betterAuth({
    appName: "DPV Operations Dashboard",
    secret,
    baseURL: appBaseUrl(),
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
    },
    session: {
      expiresIn: 60 * 60 * 8,
      updateAge: 60 * 60,
    },
    rateLimit: {
      // Shared across server instances; in-memory counters reset per instance.
      storage: "database",
      customRules: { [SIGN_IN_PATH]: { window: 60, max: 10 } },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== SIGN_IN_PATH) return;
        const key = throttleKey((ctx.body as { email?: unknown } | undefined)?.email);
        if (!key) return;
        const { allowed } = await registerLoginAttempt(key);
        if (!allowed) {
          throw new APIError("TOO_MANY_REQUESTS", {
            message: "Too many sign-in attempts for this account. Try again in 15 minutes.",
            code: "TOO_MANY_ATTEMPTS",
          });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== SIGN_IN_PATH || !ctx.context.newSession) return;
        const key = throttleKey(ctx.context.newSession.user.email);
        if (key) await clearLoginAttempts(key);
      }),
    },
    plugins: [
      admin({ ac, roles: authRoles, defaultRole: "viewer", adminRoles: ["admin"] }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as unknown as { dpvAuth?: Auth };

export function getAuth(): Auth {
  globalForAuth.dpvAuth ??= createAuth();
  return globalForAuth.dpvAuth;
}
