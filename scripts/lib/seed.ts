import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { connectionOptions } from "../../lib/db/connection";
import * as schema from "../../lib/db/schema";
import type { Role } from "../../lib/auth/permissions";

type TripStatus = (typeof schema.TRIP_STATUSES)[number];

interface SeedTrip {
  date: string;
  route: string;
  driverName: string;
  passengers: number;
  revenue: string;
  operatingCost: string;
  status: TripStatus;
}

// Fictional data only. Sorted by date so codes TRP-0001… follow the calendar.
export const SEED_TRIPS: SeedTrip[] = [
  { date: "2026-11-24", route: "Route A", driverName: "Mara Quill", passengers: 34, revenue: "1020.00", operatingCost: "410.00", status: "completed" },
  { date: "2026-11-26", route: "Route B", driverName: "Tobias Fenn", passengers: 22, revenue: "660.00", operatingCost: "380.00", status: "completed" },
  { date: "2026-11-28", route: "Route C", driverName: "Ines Calloway", passengers: 41, revenue: "1230.00", operatingCost: "520.00", status: "completed" },
  { date: "2026-11-30", route: "Route B", driverName: "Lena Brightwater", passengers: 0, revenue: "0.00", operatingCost: "180.00", status: "cancelled" },
  { date: "2026-12-01", route: "Route A", driverName: "Mara Quill", passengers: 29, revenue: "870.00", operatingCost: "405.00", status: "completed" },
  { date: "2026-12-03", route: "Route B", driverName: "Oren Pike", passengers: 8, revenue: "240.00", operatingCost: "395.00", status: "completed" },
  { date: "2026-12-05", route: "Route C", driverName: "Ines Calloway", passengers: 38, revenue: "1140.00", operatingCost: "515.00", status: "completed" },
  { date: "2026-12-06", route: "Route A", driverName: "Oren Pike", passengers: 0, revenue: "0.00", operatingCost: "0.00", status: "cancelled" },
  { date: "2026-12-08", route: "Route A", driverName: "Tobias Fenn", passengers: 31, revenue: "930.00", operatingCost: "412.50", status: "completed" },
  { date: "2026-12-10", route: "Route B", driverName: "Oren Pike", passengers: 25, revenue: "750.00", operatingCost: "388.25", status: "completed" },
  { date: "2026-12-12", route: "Route C", driverName: "Lena Brightwater", passengers: 44, revenue: "1250.00", operatingCost: "530.00", status: "completed" },
  { date: "2026-12-14", route: "Route C", driverName: "Mara Quill", passengers: 0, revenue: "0.00", operatingCost: "210.00", status: "cancelled" },
  { date: "2026-12-18", route: "Route A", driverName: "Tobias Fenn", passengers: 30, revenue: "900.00", operatingCost: "410.00", status: "scheduled" },
  { date: "2026-12-20", route: "Route B", driverName: "Lena Brightwater", passengers: 27, revenue: "810.00", operatingCost: "390.00", status: "scheduled" },
  { date: "2026-12-23", route: "Route C", driverName: "Ines Calloway", passengers: 40, revenue: "1200.00", operatingCost: "525.00", status: "scheduled" },
];

export interface SeedUser {
  email: string;
  name: string;
  role: Role;
  password: string;
}

/** The example passwords are public (README, .env.example): fine on a laptop, never on a shared database. */
export const PUBLISHED_EXAMPLE_PASSWORDS = new Set(["AdminDemo-2026", "ViewerDemo-2026"]);
const LOCAL_DB_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const MIN_REMOTE_PASSWORD_LENGTH = 12;

export function assertSafeSeedPasswords(databaseUrl: string | undefined, passwords: string[]): void {
  let host = "";
  try {
    host = databaseUrl ? new URL(databaseUrl).hostname : "";
  } catch {
    // An unparsable URL is treated as remote: the strict rule applies.
  }
  if (LOCAL_DB_HOSTS.has(host)) return;
  for (const password of passwords) {
    if (PUBLISHED_EXAMPLE_PASSWORDS.has(password) || password.length < MIN_REMOTE_PASSWORD_LENGTH) {
      throw new Error(
        `Refusing to seed a non-local database with the example passwords or one shorter than ${MIN_REMOTE_PASSWORD_LENGTH} characters. ` +
          "Set unique SEED_ADMIN_PASSWORD and SEED_VIEWER_PASSWORD values first.",
      );
    }
  }
}

export function seedUsersFromEnv(env: NodeJS.ProcessEnv = process.env): SeedUser[] {
  const adminPassword = env.SEED_ADMIN_PASSWORD;
  const viewerPassword = env.SEED_VIEWER_PASSWORD;
  if (!adminPassword || !viewerPassword) {
    throw new Error(
      "Set SEED_ADMIN_PASSWORD and SEED_VIEWER_PASSWORD (see .env.example) before seeding.",
    );
  }
  assertSafeSeedPasswords(env.DATABASE_URL, [adminPassword, viewerPassword]);
  return [
    { email: "admin@dpv-demo.test", name: "Demo Admin", role: "admin", password: adminPassword },
    { email: "viewer@dpv-demo.test", name: "Demo Viewer", role: "viewer", password: viewerPassword },
  ];
}

export async function seedDatabase(url: string, users: SeedUser[]) {
  const client = postgres(url, { ...connectionOptions(url), max: 1 });
  const db = drizzle(client, { schema });

  try {
    await db.transaction(async (tx) => {
      for (const seedUser of users) {
        const [existing] = await tx
          .select({ id: schema.user.id })
          .from(schema.user)
          .where(eq(schema.user.email, seedUser.email));

        const userId = existing?.id ?? randomUUID();
        if (existing) {
          await tx
            .update(schema.user)
            .set({ name: seedUser.name, role: seedUser.role, banned: false })
            .where(eq(schema.user.id, userId));
          const credential = and(
            eq(schema.account.userId, userId),
            eq(schema.account.providerId, "credential"),
          );
          const [current] = await tx
            .select({ password: schema.account.password })
            .from(schema.account)
            .where(credential);
          const unchanged =
            current?.password &&
            (await verifyPassword({ hash: current.password, password: seedUser.password }));
          if (!unchanged) {
            await tx
              .update(schema.account)
              .set({ password: await hashPassword(seedUser.password), updatedAt: new Date() })
              .where(credential);
            // New password: end every existing session for the account.
            await tx.delete(schema.session).where(eq(schema.session.userId, userId));
          }
        } else {
          await tx.insert(schema.user).values({
            id: userId,
            name: seedUser.name,
            email: seedUser.email,
            emailVerified: true,
            role: seedUser.role,
          });
          await tx.insert(schema.account).values({
            id: randomUUID(),
            accountId: userId,
            providerId: "credential",
            userId,
            password: await hashPassword(seedUser.password),
            updatedAt: new Date(),
          });
        }
      }

      const [admin] = await tx
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(eq(schema.user.role, "admin"))
        .limit(1);

      await tx.delete(schema.trips);
      // Reseeding also lifts any sign-in lockouts.
      await tx.delete(schema.loginThrottle);
      await tx.delete(schema.rateLimit);
      await tx.execute(sql`alter sequence trip_code_seq restart with 1`);
      for (const trip of SEED_TRIPS) {
        const [row] = await tx
          .insert(schema.trips)
          .values({
            tripDate: trip.date,
            route: trip.route,
            driverName: trip.driverName,
            passengers: trip.passengers,
            revenue: trip.revenue,
            operatingCost: trip.operatingCost,
            status: trip.status,
            createdBy: admin?.id ?? null,
          })
          .returning({ id: schema.trips.id, status: schema.trips.status });
        await tx.insert(schema.tripStatusHistory).values({
          tripId: row.id,
          fromStatus: null,
          toStatus: row.status,
          changedBy: admin?.id ?? null,
        });
      }
    });
  } finally {
    await client.end();
  }
}
