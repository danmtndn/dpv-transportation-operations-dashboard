import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import { createAccessControl } from "better-auth/plugins/access";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";

const ac = createAccessControl(defaultStatements);
const authRoles = {
  admin: ac.newRole({ ...adminAc.statements }),
  viewer: ac.newRole({ user: [], session: [] }),
};

function baseUrl(): string | undefined {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return undefined;
}

function createAuth() {
  return betterAuth({
    appName: "DPV Operations Dashboard",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: baseUrl(),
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
      customRules: { "/sign-in/email": { window: 60, max: 10 } },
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
