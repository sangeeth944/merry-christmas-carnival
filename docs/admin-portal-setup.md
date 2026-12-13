# Admin portal setup

## Important stack note

This repository is Vite + React + TypeScript + Supabase (TanStack Router). It is not a Laravel application, so the `/admin` UI is implemented as React routes. The security boundary is in Supabase PostgreSQL functions, not browser-only role checks. If this carnival has a separate Laravel repository, its URL is needed to add Laravel controllers, middleware, routes, and Blade templates there.

## 1. Apply the database schema

In Supabase Dashboard -> SQL Editor, run the complete `docs/admin-schema.sql` file.

The migration creates `public.admins`, `public.admin_sessions`, and the `admin_login`, `admin_logout`, `admin_lookup_student`, and `admin_apply_student_changes` RPC functions. Passwords are bcrypt hashes, never plaintext. Do not expose a Supabase service-role key in the browser.

## 2. Add a Super Admin manually

Replace the values and run this in Supabase SQL Editor:

```sql
insert into public.admins(login_id,name,password,role)
values (
  'admin@college.edu',
  'Carnival Super Admin',
  extensions.crypt('REPLACE_WITH_A_LONG_PASSWORD', extensions.gen_salt('bf',12)),
  'super_admin'
);
```

## 3. Add a Game Volunteer manually

```sql
insert into public.admins(login_id,name,password,role,game_name)
values (
  'GAME01',
  'Bucket Ball Volunteer',
  extensions.crypt('REPLACE_WITH_A_LONG_PASSWORD', extensions.gen_salt('bf',12)),
  'game_admin',
  'Bucket Ball Toss'
);
```

Use a different unique `login_id` and strong password for every person. There is no public admin registration. To change a password, update the row using `extensions.crypt('NEW_PASSWORD', extensions.gen_salt('bf',12))`.

## 4. Admin portal URLs

- `/admin` — sign-in only.
- `/admin/dashboard` — authenticated admin dashboard.

The QR scanner reads the immutable student `uid` encoded in the student's QR pass. Manual lookup accepts the UID, six-character `short_id`, or registered email.

## 5. Permissions enforced by the database

- `super_admin`: may grant tickets only through the audited `admin_grant_tickets` workflow. The legacy student-change RPC rejects all ticket deltas and every points mutation for this role.
- `game_admin`: may only add points, between 1 and 100 in each call. The RPC rejects ticket changes and attempts to set the total, even if a user manually calls the API.
- Student details are returned only for the single requested identifier. Admin clients cannot directly select the entire `students` table through these admin functions.

Successful changes update the student's row and the leaderboard projection; the existing Supabase Realtime subscriptions can refresh the student's dashboard.

## 6. Camera notes

Camera scanning requires HTTPS (or localhost), browser camera permission, and a camera. If scanning cannot start, use manual lookup.

## 7. Verification checklist

1. Run `docs/admin-schema.sql`.
2. Insert one Super Admin and one Game Admin using the examples above.
3. Sign in at `/admin` with each account.
4. Confirm the Super Admin sees only ticket-management controls, while Game Admins see only point-award controls.
5. Try `admin_apply_student_changes` as Game Admin with a ticket delta or 101 points; Supabase should reject it.
6. Run `docs/admin-ticket-workflow.sql` after the base schema. Test flag rewards with the default 5 tickets per flag and with a documented manual override. Confirm the student's ticket balance updates through Supabase Realtime.

No live Supabase test or production build has been run from this GitHub connection yet.

## 8. Game-admin individual and group matches

After the existing schema has been applied, run `docs/game-admin-match-workflow.sql` in Supabase SQL Editor. This creates the role-checked RPCs used by the game volunteer portal:

- `admin_start_individual_game`: atomically checks and deducts entry tickets from one student.
- `admin_start_group_game`: validates both rosters and ticket balances, then deducts tickets from every player in one database transaction.
- `admin_award_game_points`: grants 1–100 points to the individual or every member of the selected winning team, and records the match award.

The Game Admin portal saves its current screen, individual player, team rosters, ticket amount, points amount, and winner in this browser's `localStorage`. It resumes after a refresh or device sleep on the same browser/device. The saved state is local to that device; it is not shared between volunteers or browsers.

After deploying the frontend and applying the SQL migration, test with disposable student accounts: individual entry deduction and award, group entry deduction with a player who has insufficient tickets, duplicate-player prevention, team winner award, and refresh recovery during each active screen. Confirm Realtime subscriptions update student balances.


## 9. Persistent sign-in sessions

After the base admin schema is installed, run `docs/admin-persistent-sessions.sql` in Supabase SQL Editor.

- Student Supabase Auth sessions are already configured with persistent browser storage and automatic token refresh. The student sign-in page redirects authenticated students to `/home`, and successful sign-in replaces the login history entry.
- Admin tokens and profiles are now stored in browser `localStorage`, not `sessionStorage`. The admin sign-in route redirects an existing session to `/admin/dashboard`.
- Opening the admin dashboard validates the token with `admin_refresh_session` and extends its expiry by 30 days. The migration sets a 30-day expiry for new sessions and extends currently active sessions.
- Explicit Sign Out revokes the admin session and clears the saved browser credentials. Student Sign Out clears the Supabase Auth session.

Admin sessions are persistent across refreshes, browser back navigation, and closing/reopening the same browser on the same device, subject to the 30-day idle expiry. Browser storage is device/browser-specific; a different browser or cleared site data requires signing in again. For shared/public devices, always use Sign Out.
