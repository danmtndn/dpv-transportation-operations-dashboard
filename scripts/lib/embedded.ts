import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

/**
 * embedded-postgres refuses to start if a `postmaster.pid` is left behind by a
 * previous run that was killed (e.g. Ctrl+C twice or a SIGKILL). Clear it when
 * the recorded PID is no longer alive so `npm run db:local` can be restarted.
 */
function clearStalePidFile(dataDir: string) {
  const pidFile = path.join(dataDir, "postmaster.pid");
  if (!existsSync(pidFile)) return;
  const pid = Number.parseInt(readFileSync(pidFile, "utf8").split("\n")[0] ?? "", 10);
  if (!Number.isInteger(pid) || pid <= 0) return;
  try {
    process.kill(pid, 0);
  } catch {
    rmSync(pidFile, { force: true });
  }
}

export interface LocalPostgresOptions {
  dataDir: string;
  port: number;
  persistent: boolean;
  databases: string[];
}

export async function startLocalPostgres(options: LocalPostgresOptions) {
  const pg = new EmbeddedPostgres({
    databaseDir: path.resolve(options.dataDir),
    port: options.port,
    user: "postgres",
    password: "postgres",
    persistent: options.persistent,
    onLog: () => {},
  });

  clearStalePidFile(options.dataDir);
  if (!existsSync(path.join(options.dataDir, "PG_VERSION"))) {
    await pg.initialise();
  }
  try {
    await pg.start();
  } catch (error) {
    throw new Error(`Could not start local Postgres on port ${options.port}. Is the port already in use?`, {
      cause: error,
    });
  }

  for (const name of options.databases) {
    try {
      await pg.createDatabase(name);
    } catch (error) {
      if (!String(error).includes("already exists")) throw error;
    }
  }

  return {
    url: (database: string) =>
      `postgres://postgres:postgres@localhost:${options.port}/${database}`,
    stop: () => pg.stop(),
  };
}
