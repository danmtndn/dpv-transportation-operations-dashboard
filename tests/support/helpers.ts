import { seedDatabase, seedUsersFromEnv } from "../../scripts/lib/seed";
import { POST as authPost } from "../../app/api/auth/[...all]/route";

export const BASE_URL = "http://localhost:3000";

export const ADMIN = { email: "admin@dpv-demo.test", password: "admin-test-password" };
export const VIEWER = { email: "viewer@dpv-demo.test", password: "viewer-test-password" };

export async function resetDatabase() {
  await seedDatabase(process.env.DATABASE_URL!, seedUsersFromEnv());
}

export async function signIn(credentials: { email: string; password: string }) {
  const response = await authPost(
    new Request(`${BASE_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE_URL },
      body: JSON.stringify(credentials),
    }),
  );
  return {
    status: response.status,
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  };
}

export async function sessionCookie(credentials: { email: string; password: string }) {
  const { status, cookie } = await signIn(credentials);
  if (status !== 200 || !cookie) throw new Error(`Sign-in failed for ${credentials.email}: ${status}`);
  return cookie;
}

export function apiRequest(
  path: string,
  options: {
    method?: string;
    cookie?: string;
    body?: unknown;
    rawBody?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const headers = new Headers({ origin: BASE_URL });
  if (options.cookie) headers.set("cookie", options.cookie);
  let body: string | undefined = options.rawBody;
  if (options.body !== undefined) body = JSON.stringify(options.body);
  if (body !== undefined) headers.set("content-type", "application/json");
  for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
  return new Request(`${BASE_URL}${path}`, { method: options.method ?? "GET", headers, body });
}

/** Calls a Better Auth endpoint (e.g. "/admin/list-users") as the given session. */
export function authRequest(
  path: string,
  options: { method?: string; cookie?: string; body?: unknown } = {},
) {
  const headers = new Headers({ origin: BASE_URL });
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return new Request(`${BASE_URL}/api/auth${path}`, {
    method: options.method ?? "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

export function routeContext<T extends Record<string, string>>(params: T) {
  return { params: Promise.resolve(params) };
}
