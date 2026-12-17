import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { startLocalPostgres } from "../../scripts/lib/embedded";
import { runMigrations } from "../../scripts/lib/migrate";
import type { TestProject } from "vitest/node";

// Starts the throwaway Postgres that test.env.DATABASE_URL (vitest.config.mts) points at.
export default async function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("vitest.config.mts must set test.env.DATABASE_URL");
  const url = new URL(databaseUrl);
  const dataDir = mkdtempSync(path.join(tmpdir(), "dpv-test-pg-"));
  const pg = await startLocalPostgres({
    dataDir,
    port: Number(url.port),
    persistent: false,
    databases: [url.pathname.slice(1)],
  });
  await runMigrations(url.toString());
  return async () => {
    await pg.stop();
  };
}
