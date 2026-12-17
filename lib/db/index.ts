import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { connectionOptions } from "./connection";

export type Database = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { dpvDb?: Database };

export function getDb(): Database {
  if (globalForDb.dpvDb) return globalForDb.dpvDb;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local (see README → Setup).",
    );
  }
  const client = postgres(url, connectionOptions(url));
  globalForDb.dpvDb = drizzle(client, { schema });
  return globalForDb.dpvDb;
}
