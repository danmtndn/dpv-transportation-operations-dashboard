import { requireEnv } from "./lib/load-env";
import { runMigrations } from "./lib/migrate";

runMigrations(requireEnv("DATABASE_URL"))
  .then(() => console.log("Migrations applied."))
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exit(1);
  });
