import { startLocalPostgres } from "./lib/embedded";

const PORT = 54329;

async function main() {
  const pg = await startLocalPostgres({
    dataDir: ".pgdata",
    port: PORT,
    persistent: true,
    databases: ["dpv"],
  });

  console.log(`Local Postgres 17 running on port ${PORT} (data in .pgdata/).`);
  console.log(`DATABASE_URL=${pg.url("dpv")}`);
  console.log("Press Ctrl+C to stop.");

  const shutdown = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
