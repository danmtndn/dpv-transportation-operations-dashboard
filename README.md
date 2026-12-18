# Transportation Operations Dashboard

A small internal tool for a transportation team: sign in, manage **trips**, and see a **dashboard** of trip counts, revenue, operating expenses and profit with charts. Two roles: **Admin** can create, edit, delete and change the status of trips; **Viewer** can look and export. Permissions are enforced on the server.

**Stack:** Next.js 16 (React 19, App Router) · TypeScript · Next.js route handlers (Node.js) · PostgreSQL 17 · Drizzle ORM · Better Auth · Zod · Recharts · Tailwind CSS · Vitest

---

## Quick start (no accounts needed)

Requirements: **Node.js 22.12+** and npm (`.nvmrc` pins 22). Postgres is downloaded by `npm install` (the `embedded-postgres` package), so you don't need Docker or a local Postgres install.

```bash
git clone https://github.com/danmtndn/dpv-transportation-operations-dashboard.git
cd dpv-transportation-operations-dashboard
npm install
cp .env.example .env.local          # then set BETTER_AUTH_SECRET (command is in the file)

# terminal 1: local Postgres 17 on port 54329 (data kept in .pgdata/)
npm run db:local

# terminal 2
npm run db:setup                    # apply migrations + seed 15 trips and 2 users
npm run dev                         # http://localhost:3000
```

### Test logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@dpv-demo.test` | `AdminDemo-2026` |
| Viewer | `viewer@dpv-demo.test` | `ViewerDemo-2026` |

These are fictional demo accounts for local use. The seed reads the passwords from `SEED_ADMIN_PASSWORD` / `SEED_VIEWER_PASSWORD`, so you can change them in `.env.local` and run `npm run db:seed` again.

### Using Supabase (or any Postgres) instead

1. Create a Supabase project. Copy **Project Settings → Database → Connection string → Transaction pooler** (port `6543`).
2. Put it in `.env.local` as `DATABASE_URL` (prepared statements are switched off automatically for port 6543, which the pooler requires).
3. `npm run db:setup`, then `npm run dev`. You don't need `db:local`.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `BETTER_AUTH_SECRET` | yes | Secret for signing sessions (32+ random bytes) |
| `BETTER_AUTH_URL` | yes | The app's base URL, e.g. `http://localhost:3000`. It must match the port you open in the browser |
| `SEED_ADMIN_PASSWORD`, `SEED_VIEWER_PASSWORD` | for `db:seed` | Seeded account passwords. Quote a value if it contains `#`. The example values only work against a local database; anywhere else use unique passwords of 12+ characters |

Only `.env.example` is committed. `.env*` files are git-ignored.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run db:local` | Start embedded Postgres 17 on `:54329` |
| `npm run db:generate` | Generate a SQL migration from `lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations in `drizzle/` to `DATABASE_URL` |
| `npm run db:seed` | Reset trips to the 15 seed trips; create or update the demo users |
| `npm run db:setup` | `db:migrate` + `db:seed` |
| `npm run test` | Vitest. Starts its own throwaway Postgres on `:54330`, so you don't need `db:local` |
| `npm run verify` | lint + typecheck + tests + production build |

---

## What's in the app

- **Trips** (`/trips`): list of trips (Trip ID, date, route, driver, passengers, revenue, operating cost, profit, status), 10 per page, **sorted and paged on the server** (click a column header; everything lives in the URL, e.g. `/trips?status=completed&sort=profit&order=desc&page=2`). Status tabs show counts. Every trip has a **status history** (who changed what, from → to, and when). Admins also get **Add**, **Edit** and **Delete** (soft delete: the row is kept with `deleted_at`/`deleted_by` and hidden everywhere). **Export CSV** downloads the current filter and sort.
- **Status rules:** `scheduled → completed | cancelled`, `cancelled → scheduled`; `completed` is final. The status dropdown only offers allowed moves; the API answers anything else with 409, and a Postgres trigger rejects it even for direct SQL. Each change locks the row (`SELECT … FOR UPDATE`) and writes its history row in the same transaction, so two admins changing the same trip at once can't both win.
- **Dashboard** (`/dashboard`): **date-range and route filters** (in the URL), total trips (with a scheduled/cancelled breakdown), completed trips, total revenue, total operating expenses and profit. **Money counts completed trips only.** Three charts, *revenue vs operating cost by route*, *profit by route* (losses go below zero) and *revenue by date*, all with hover tooltips, plus a totals table and a CSV export of the filtered trips.
- **Look:** dark header and footer bands with a cyan glow line, green accents, a map-pin mark and a faint network background. **Light, dark and system themes** (toggle in the header; stored in a cookie so the server renders the right theme with no flash). Animations (cards rising in, count-up totals, chart transitions) are off for users who prefer reduced motion.
- **Works on any screen width without sideways scrolling:** the trips table becomes cards with a *Sort by* menu below 1280px, and the route totals become short blocks on phones.
- **Confirmations:** deleting a trip and marking one completed (which is final) both ask first, with focus on *Cancel*.
- **API** (all JSON, all need a session):

| Method | Path | Admin | Viewer | Notes |
|---|---|---|---|---|
| GET | `/api/trips` | ✓ | ✓ | `status`, `route`, `from`, `to`, `sort` (`date` `code` `route` `driver` `passengers` `revenue` `operatingCost` `profit` `status`), `order` (`asc`/`desc`), `page`, `pageSize` (≤ 100, default 20). Returns `{ trips, pagination: { page, pageSize, total, totalPages } }` |
| POST | `/api/trips` | ✓ | 403 | Create a trip; returns 201 |
| GET | `/api/trips/:id` | ✓ | ✓ | One trip |
| PATCH | `/api/trips/:id` | ✓ | 403 | Edit any of `date`, `route`, `driverName`, `passengers`, `revenue`, `operatingCost` (status has its own endpoint) |
| DELETE | `/api/trips/:id` | ✓ | 403 | Soft delete; returns 204 |
| PATCH | `/api/trips/:id/status` | ✓ | 403 | `{ "status": "completed" }`; 409 if the change isn't allowed |
| GET | `/api/trips/:id/history` | ✓ | ✓ | Status changes, oldest first |
| GET | `/api/trips/export` | ✓ | ✓ | CSV of the filtered, sorted trips (same filters as the list, max 10,000 rows) |
| GET | `/api/dashboard` | ✓ | ✓ | Summary + by-route + by-date; optional `route`, `from`, `to` |

Errors always look like `{ "error": { "code", "message", "details"? } }`. For example, `POST /api/trips` with `"revenue": -5` returns **400** with `details.revenue = ["Revenue cannot be negative."]`, and an unknown status returns `"Status must be one of: scheduled, completed, cancelled."`.

| HTTP | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` / `INVALID_JSON` | Bad body or query; `details` maps each field to its messages |
| 401 | `UNAUTHENTICATED` | No valid session |
| 403 | `FORBIDDEN` / `INVALID_ORIGIN` | Role lacks the permission / write from another origin |
| 404 | `NOT_FOUND` | Unknown or deleted trip id |
| 409 | `INVALID_TRANSITION` | Status change not allowed from the current status |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | Body over 16 KB / not `application/json` |

---

## Technical summary

### Architecture

```
Browser ─ server-rendered pages (read)  ─┐
        ─ fetch('/api/…') (write)        ─┤
proxy.ts: no session cookie → /login (UX only)
                                          ▼
app/(app)/*/page.tsx               app/api/*/route.ts
  requirePageUser()                  handle() → requirePermission() → Zod .strict() parse
              └──────────────┬───────────────┘
                lib/trips/service.ts · lib/dashboard/service.ts   (only code that queries trips)
                             ▼
                Drizzle → PostgreSQL  (CHECK, enum, numeric(12,2), status trigger, RLS on)
```

- **One Next.js app** holds both the React UI and the Node.js API (route handlers). Pages read through the same service functions the API uses. All writes go through the API, so validation and permission checks happen in exactly one place.
- **Authorization lives on the server.** Every route handler calls `requirePermission(request, "trip:create" | …)` before reading input, and every page calls `requirePagePermission(…)`. Roles map to permissions in one small table (`lib/auth/permissions.ts`), and an unknown role gets nothing. Hiding buttons in the UI is only a convenience.
- **Hardened against common attacks** (results under *Security testing* below):
  - writes must come from the app's own origin as JSON of 16 KB or less (CSRF);
  - sign-in is limited per IP and per account (brute force);
  - neither role can use Better Auth's user-management endpoints;
  - pages get a nonce-based Content-Security-Policy and standard security headers;
  - remote database connections use TLS.
- **Validation happens twice.** Zod schemas (`lib/trips/validation.ts`) give clear per-field errors and reject unknown fields. Postgres `CHECK` constraints and the `trip_status` enum enforce the same rules underneath.
- **Money is exact.** Values are stored as `numeric(12,2)`, summed in SQL with `filter (where status = 'completed')`, and sent as strings. JavaScript floats are used only to draw the charts.
- **Trip IDs:** a UUID primary key for the API, plus a readable `TRP-0001` code generated by a Postgres sequence.
- **Auth:** Better Auth email/password with sign-up disabled and the admin plugin's `role` field holding `admin` or `viewer`. Sessions are rows in Postgres behind an httpOnly, `SameSite=Lax` cookie; they last 8 hours (extended while in use) and sign-out deletes the row, so a stolen cookie stops working at once. No JWTs: the app is one server-rendered origin, and database sessions can be revoked instantly where a JWT stays valid until it expires.
- **Database portability:** the same migrations run on Supabase, on the embedded local Postgres, and on the throwaway test database.

Database schema: [`drizzle/`](drizzle/) migrations (generated from [`lib/db/schema.ts`](lib/db/schema.ts)). Seed data: [`scripts/lib/seed.ts`](scripts/lib/seed.ts).

### How I tested

- **Automated tests: 160 Vitest tests against a real Postgres.** The test setup boots a fresh Postgres 17, runs the real migrations and seeds the real data. Tests then call the actual route handlers with real Better Auth session cookies. They cover:
  - every endpoint returns 401 when signed out and 403 for a viewer's writes;
  - validation errors (negative money, too many decimals, non-integer passengers, invalid status, impossible dates such as Feb 30, unknown fields, invalid JSON);
  - 404 for unknown trip ids;
  - the status filter, pagination (totals, last page, past the end) and sorting by every money column with a stable tie-breaker;
  - status rules: every forbidden change returns 409 and writes no history, two simultaneous changes give one 200 and one 409, and the database trigger rejects a direct SQL update;
  - history rows (who, when, from → to) on create and on every change;
  - edit (partial updates, unknown/`status` fields refused, viewer 403, other origin 403) and soft delete (hidden from the list, counts, dashboard, export and history; a second delete is 404);
  - dashboard date-range and route filters checked against hand-worked totals;
  - CSV export: headers, filters, sort, and formula injection (`=`, `+`, `-`, `@` prefixed with `'`);
  - dashboard totals checked against values I worked out by hand from the seed ($8,090.00 revenue, $3,955.75 cost, $4,134.25 profit, plus per-route figures);
  - money totals ignoring scheduled and cancelled trips until a trip becomes completed;
  - sign-in for both demo users, a wrong password, and sign-up being blocked;
  - security regressions: Better Auth admin endpoints refused for both roles, cross-origin and `text/plain` writes refused, oversized bodies, `__proto__`/`constructor` keys, account lockout after 5 attempts, the production secret guard and database TLS.
- **Static checks:** ESLint, `tsc` in strict mode and `next build`, all run together by `npm run verify`.
- **Manual pass over HTTP** using the dev server and curl as signed-out, Viewer and Admin users. This is how I found the dotenv `#` bug described below.
- **Attack pass** against a production build: about 50 attempts at authentication, session, role, CSRF, injection, XSS and header weaknesses, first with curl, then in headless Chromium (login, adding a trip and changing status through the real UI under the CSP, stored XSS payloads, framing). It found five real issues, which are now fixed and covered by tests (see *Security testing*).
- **Visual pass** with headless-browser screenshots at 1280px and 375px, in light and dark. It caught number columns running together in the route table, and later chart cards and screen-reader-only header labels widening the page on phones.

### Using AI

- **Tools:** Claude Code (Anthropic's Claude) in the terminal.
- **What it helped with:**
  - turning the brief into a requirements traceability matrix and a phased plan;
  - writing design notes and a set of project rules for the AI agent (server-side checks, exact money, docs updated with code), so its output stayed consistent;
  - scaffolding the project, the Drizzle schema and migration, the seed data, the API, the UI and the tests;
  - checking that the dashboard totals in the seed add up;
  - running the security attack pass and the headless-browser checks.
- **How I kept it correct:** I reviewed every change, and the project rules make the AI record each of its own mistakes and the fix.
- **Where the AI got it wrong:** it chose `AdminDemo#2026` as the demo password in `.env.example`. dotenv treats an unquoted `#` as the start of a comment, so the seed script quietly stored the password as `AdminDemo`, and signing in with the documented password failed. The automated tests passed anyway, because they set passwords directly in the Vitest config instead of going through dotenv. The manual curl walkthrough caught it. I confirmed it by printing the parsed value, changed the passwords to `-2026`, and added a "quote values that contain `#`" note to `.env.example`. The attack pass caught two more AI mistakes: it had copied Better Auth's example Admin role, which quietly granted every user-management power (impersonation, password resets), and its error helper crashed on a `?constructor=1` query. Both are fixed and tested. Two smaller ones: a dependency conflict, and a test that copied the code it was supposed to check.
- **Testing before submission:** see *How I tested* above.

### Security testing

An attack pass against a production build (`next start`), first with curl and then in headless Chromium. Each fix has a regression test in [`tests/security.test.ts`](tests/security.test.ts).

| Attack | Before | After |
|---|---|---|
| Admin session calls Better Auth's `admin/list-users`, `impersonate-user`, `set-user-password` | allowed | 403 for every role |
| Cross-origin `POST`/`PATCH` with the Admin cookie, `text/plain` body | accepted | 403 `INVALID_ORIGIN` / 415 |
| Password guessing with a rotating `X-Forwarded-For` | never blocked | locked after 5 attempts per account (15 min) |
| `GET /api/trips?constructor=1`, `__proto__` keys in a body | 500 | 400 |
| Security headers | none | nonce CSP, `X-Frame-Options`, `nosniff`, Referrer and Permissions policies, HSTS |
| Signed-in user with no role opens the pages | data shown | `/no-access` |
| 2 MB body, remote DB without TLS, placeholder secret in production, login submitted before hydration | accepted | 413, TLS required, refuses to start, POST only |

Already blocked, and still blocked:
- no session, forged cookies and replaying a cookie after sign-out;
- a Viewer editing, deleting or changing status; cross-site `DELETE`/`PATCH`; setting `status`, `code`, `createdBy` or `deletedAt` through edit;
- SQL in `sort`, `order`, `route` and the dates; huge `page`/`pageSize` values; spreadsheet formulas in exported text;
- sign-up, and a Viewer writing data or setting their own role;
- SQL injection in the filter, the trip ID and the email;
- extra fields such as `createdBy`, and an open redirect through `callbackURL`;
- `Host` header injection;
- stored XSS in the route and driver name (rendered as text);
- user enumeration through the login error.

### Known limitations

- Deleted trips can't be restored from the UI (the rows are kept, so it's a small addition). Edits to fields other than status aren't recorded in the history.
- CSV export stops at 10,000 rows; beyond that it asks you to narrow the filters.
- The seed refuses the example passwords on a non-local database, but there's no password change screen yet.
- No user management screen. Accounts come from the seed script.
- The app connects to the database as its owner. Production should use a least-privilege role.
- No browser end-to-end test suite in CI; the UI was checked with a headless-browser script and by hand.
- A known email can be locked out for 15 minutes by someone guessing its password (the usual lockout trade-off).
- Trip dates are calendar dates with no time zone.

### What I'd improve with more time

1. A full audit log: field-level edit history, deletes and restores, and sign-ins.
2. Playwright end-to-end tests for the main flows, run in GitHub Actions with `npm run verify` on every PR.
3. A user admin screen (invite, change role, deactivate) built on Better Auth's admin plugin, granting the Admin role only the plugin permissions that screen needs.
4. Deploy to Vercel + Supabase with a least-privilege database role.
