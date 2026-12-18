import type { Options } from "postgres";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function connectionOptions(url: string): Options<Record<string, never>> {
  const parsed = new URL(url);
  const usesTransactionPooler = parsed.port === "6543";
  // Encrypt connections to any non-local database (e.g. Supabase) so the
  // password and data never cross the internet in clear text. An explicit
  // ?sslmode= in DATABASE_URL (e.g. verify-full) takes precedence.
  const needsTls = !LOCAL_HOSTS.has(parsed.hostname) && !parsed.searchParams.has("sslmode");
  return {
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    prepare: !usesTransactionPooler,
    ...(needsTls && { ssl: "require" as const }),
    onnotice: () => {},
  };
}
