import { requireEnv } from "./lib/load-env";
import { SEED_TRIPS, seedDatabase, seedUsersFromEnv } from "./lib/seed";

async function main() {
  const users = seedUsersFromEnv();
  await seedDatabase(requireEnv("DATABASE_URL"), users);
  console.log(`Seeded ${SEED_TRIPS.length} trips and ${users.length} users:`);
  for (const u of users) console.log(`  ${u.role.padEnd(6)} ${u.email}`);
}

main().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
