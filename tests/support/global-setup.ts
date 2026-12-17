import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { startLocalPostgres } from "../../scripts/lib/embedded";
import { runMigrations } from "../../scripts/lib/migrate";
import { TEST_DATABASE_PORT } from "../../vitest.config";

export default async function setup() {
  const dataDir = mkdtempSync(path.join(tmpdir(), "dpv-test-pg-"));
  const pg = await startLocalPostgres({
    dataDir,
    port: TEST_DATABASE_PORT,
    persistent: false,
    databases: ["dpv_test"],
  });
  await runMigrations(pg.url("dpv_test"));
  return async () => {
    await pg.stop();
  };
}
