import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { TRIP_STATUSES } from "../trips/types";

// ── Better Auth (email/password + admin plugin). Matches the Drizzle schema
// Better Auth 1.7 generates; RLS added so Supabase's REST keys see nothing.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
}).enableRLS();

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
).enableRLS();

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
).enableRLS();

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
).enableRLS();

// Better Auth's rate-limit counters (rateLimit.storage = "database"), so the
// per-IP limit is shared by every server instance instead of kept in memory.
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
}).enableRLS();

// Per-account sign-in throttle (lib/auth/login-throttle.ts). Keyed by the
// lower-cased email so rotating IP addresses cannot reset the count.
export const loginThrottle = pgTable("login_throttle", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull(),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

// ── Trips

export { TRIP_STATUSES };

export const tripStatus = pgEnum("trip_status", TRIP_STATUSES);

export const tripCodeSeq = pgSequence("trip_code_seq", { startWith: 1 });

export const trips = pgTable(
  "trips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code")
      .notNull()
      .unique()
      .default(sql`('TRP-' || lpad(nextval('trip_code_seq')::text, 4, '0'))`),
    tripDate: date("trip_date", { mode: "string" }).notNull(),
    route: text("route").notNull(),
    driverName: text("driver_name").notNull(),
    passengers: integer("passengers").notNull(),
    revenue: numeric("revenue", { precision: 12, scale: 2 }).notNull(),
    operatingCost: numeric("operating_cost", { precision: 12, scale: 2 }).notNull(),
    status: tripStatus("status").notNull().default("scheduled"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    // Soft delete: the row is kept for audit, but every read filters it out.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: text("deleted_by").references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    index("trips_status_idx").on(table.status),
    index("trips_trip_date_idx").on(table.tripDate),
    index("trips_route_idx").on(table.route),
    index("trips_deleted_at_idx").on(table.deletedAt),
    check("trips_route_length", sql`char_length(trim(${table.route})) between 1 and 80`),
    check(
      "trips_driver_name_length",
      sql`char_length(trim(${table.driverName})) between 1 and 120`,
    ),
    check("trips_passengers_range", sql`${table.passengers} between 0 and 500`),
    check("trips_revenue_non_negative", sql`${table.revenue} >= 0`),
    check("trips_operating_cost_non_negative", sql`${table.operatingCost} >= 0`),
  ],
).enableRLS();

export type TripRow = typeof trips.$inferSelect;

// One row per status change, including the initial status when a trip is
// created (from_status null). Written in the same transaction as the change.
export const tripStatusHistory = pgTable(
  "trip_status_history",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    fromStatus: tripStatus("from_status"),
    toStatus: tripStatus("to_status").notNull(),
    changedBy: text("changed_by").references(() => user.id, { onDelete: "set null" }),
    changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("trip_status_history_trip_idx").on(table.tripId, table.id),
    check(
      "trip_status_history_changes_status",
      sql`${table.fromStatus} is distinct from ${table.toStatus}`,
    ),
  ],
).enableRLS();
export type NewTripRow = typeof trips.$inferInsert;
