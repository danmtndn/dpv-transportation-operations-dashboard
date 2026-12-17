import { existsSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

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

  if (!existsSync(path.join(options.dataDir, "PG_VERSION"))) {
    await pg.initialise();
  }
  await pg.start();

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
