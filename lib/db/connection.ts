import type { Options } from "postgres";

export function connectionOptions(url: string): Options<Record<string, never>> {
  const usesTransactionPooler = new URL(url).port === "6543";
  return {
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    prepare: !usesTransactionPooler,
    onnotice: () => {},
  };
}
