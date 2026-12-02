# PROJECT_STATUS

Branch: `develop` (from `master` @ 16ac966). Last updated: 2026-12-02.

## Environment limits (important)
- Work is done on a clone in Claude's sandbox. There is NO GitHub write access, so nothing is pushed. Deliver via `git am` patches (see Continuation).
- Tests ran against local PostgreSQL **16** (sandbox), not 18. Schema is plain SQL and expected to work on 18, but is unverified there.

## Completed
- Repo inspected: architecture, API, security, Docker reviewed (see findings below).
- A. Booking management: `GET /api/bookings`, `GET /api/bookings/[id]`, `DELETE /api/bookings/[id]` (transactional, ride row locked first, seats restored, duplicate/unauthorized cancel blocked).
- DB migrations + runner added (`db/migrations`, `scripts/migrate.mjs`).

## Files changed
`app/api/bookings/route.ts` (added GET), `app/api/bookings/[id]/route.ts` (new), `db/migrations/001_baseline.sql`, `002_booking_cancellation.sql`, `scripts/migrate.mjs`, `scripts/test-bookings.mjs`, docs.

## Database migrations
- 001_baseline: RECONSTRUCTED from queries (repo had no schema). Idempotent. Compare with your real DB (`pg_dump --schema-only`) before relying on it.
- 002: `bookings.cancelled_at`, index on `(passenger_id, created_at)`.

## Tests completed (verified, 19/19 passing: `node scripts/test-bookings.mjs` with server running)
Register, ride create, booking, seat deduction, duplicate booking (409), overbooking (400), last seat, my bookings, details, cross-user view/cancel blocked (404), unauthenticated (401), cancel, seat restore, double-cancel (409), rebook after cancel, invalid id (400).
Not yet tested: concurrency race (parallel bookings), login failures, ride edit/cancel authorization, search.

## Findings (open)
1. No schema/migrations in repo (fixed partially above).
2. `GET /api/rides` lists rides with 0 seats and past dates (confirmed). Fix in C.
3. `/api/db-test` is public and unauthenticated; remove or protect.
4. No rate limiting; no Origin/CSRF check on cookie-authenticated POST/PATCH/DELETE (sameSite=lax helps but is not enough alone).
5. Login: no throttling; user enumeration is avoided (good), but no timing equalization for unknown emails.
6. Ride PATCH can set `available_seats` independently of existing bookings (can corrupt seat counts); POST ride doesn't forbid pickup == destination (PATCH does).
7. Cancelling a ride does not cancel/notify its bookings.
8. `/api/my-rides` returns snake_case and omits `status`; inconsistent with other APIs.
9. `lib/auth.ts` throws at import if `AUTH_SECRET` missing; `compose.yaml` does not pass `AUTH_SECRET` to the app (container will fail). No minimum secret length check.
10. `lib/db.ts`: `Number(undefined)` port is NaN if PGPORT unset.
11. `tsc` reports `LayoutProps` unresolved until `next typegen`/build runs (not a real bug).
12. No tests existed; no CI; `README` is minimal.
13. JWT carries name/email; profile edits (B) must refresh the session.

## Pending (in order)
B profiles, C discovery (fix #2), D notifications (in-app table, free), E security (#3-#6, #9), F more tests (concurrency), G Docker/Terraform/docs, then UI redesign.

## Exact next task
Start B: `GET/PATCH /api/profile` (fullName, optional phone), refresh session cookie on name change, add tests to `scripts/`.

## Continuation instruction
Repo: https://github.com/vinaykumar-mutyala/studentride. Apply work with `git checkout -b develop && git am studentride-*.patch`, run `npm ci`, set PG* + AUTH_SECRET, `node scripts/migrate.mjs`, `npx next dev -p 3100`, `node scripts/test-bookings.mjs`. Resume at "Exact next task".
