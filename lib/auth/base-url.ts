// Public origin of the app. Shared by Better Auth (cookies, trusted origins)
// and the same-origin check on our own mutating API routes.
export function appBaseUrl(): string | undefined {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return undefined;
}

const PLACEHOLDER_SECRETS = new Set(["replace-with-32-plus-random-bytes"]);

/**
 * Better Auth only refuses its built-in default secret in production. Also
 * refuse a missing, short or copied-from-.env.example secret, which would
 * let anyone who reads the repo forge session cookies.
 */
export function assertUsableSecret(secret: string | undefined, nodeEnv = process.env.NODE_ENV) {
  if (nodeEnv !== "production") return;
  if (!secret || secret.length < 32 || PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error(
      "BETTER_AUTH_SECRET must be a random value of at least 32 characters in production " +
        "(generate one with `openssl rand -base64 32`).",
    );
  }
}
