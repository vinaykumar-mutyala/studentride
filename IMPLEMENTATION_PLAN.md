# IMPLEMENTATION_PLAN
Order: A bookings (done) → B profiles → C discovery → D notifications → E security → F testing → G deployment → UI redesign (last, UI-only).
- B: `GET/PATCH /api/profile`; validate name; optional `phone` column (migration 003); re-issue session on change.
- C: `GET /api/rides` query params `pickup`, `destination` (ILIKE with escaped wildcards), `date`, `minSeats`, `maxPrice`, `sort` (date|price|newest, asc/desc allow-list); always `status='active' AND available_seats>0 AND ride_date >= CURRENT_DATE`; pagination.
- D: `notifications` table + `GET /api/notifications`, `PATCH` mark read; created inside the same transaction as booking/cancel/ride-update. Email is optional later (free SMTP); none by default.
- E: shared `lib/security.ts` (Origin check, in-memory rate limiter for single instance, Postgres-backed option later), remove `/api/db-test`, seat-safe ride edit, secret validation, security headers.
- F: extend `scripts/` tests, add concurrency test, add `npm test` script.
- G: fix compose env, add migrate step, `.env.example`, DEPLOYMENT.md, `infra/terraform` (plan only, no apply).
