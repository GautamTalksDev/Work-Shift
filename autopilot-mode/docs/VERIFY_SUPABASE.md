# Verify Supabase database is working

Use this checklist to confirm the database is set up correctly and the app can read/write it.

## 1. Same project everywhere

Sessions are created by the **API** and read by the **dashboard** and **Supabase Table Editor**. They must all point to the **same** Supabase project.

| Place | Variable | Must match |
|-------|----------|------------|
| API | `services/api/.env` → `SUPABASE_URL` | Same project URL |
| Dashboard | `apps/dashboard/.env.local` → `NEXT_PUBLIC_SUPABASE_URL` | Same as API |
| Workers | `services/workers/.dev.vars` → `SUPABASE_URL` | Same as API (for Slack draft, etc.) |
| Table Editor | The project you open in [Supabase Dashboard](https://supabase.com/dashboard) | Same URL |

**Check:** Compare `SUPABASE_URL` in `services/api/.env` with `NEXT_PUBLIC_SUPABASE_URL` in `apps/dashboard/.env.local`. They must be identical (e.g. `https://abcdefgh.supabase.co`).

When you start the API, the log line `API listening` includes `supabaseProject` — that URL should match the one in your Supabase Dashboard.

**If the dashboard shows a session but Table Editor shows "This table is empty":** You are almost certainly viewing a **different** Supabase project in the Table Editor. The dashboard shows which project it uses: in the top status bar, look for the grey pill with a database icon and a hostname (e.g. `abc123.supabase.co`). In [Supabase Dashboard](https://supabase.com/dashboard), open the project that has **that exact hostname** in its URL (Settings → General → Reference ID / URL). Then open Table Editor → `autopilot_sessions` in that project. You should see the row there. If you have multiple projects, the one in the status bar is the one with the data.

## 2. Migration applied

The app expects the schema from `packages/database/migrations/RUN_ALL_IDEMPOTENT.sql`.

1. Open [Supabase](https://supabase.com/dashboard) → your project → **SQL Editor**.
2. Paste the full contents of `RUN_ALL_IDEMPOTENT.sql`.
3. Run it. It is idempotent (safe to run more than once).

You should see tables: `autopilot_sessions`, `corporate_activities`, `events_stream`, `approvals_queue`, `approvals_decisions`, `launched_projects`, `message_templates`, `slack_workspace_tokens`, plus RLS policies and indexes.

## 3. Required env vars

**API** (`services/api/.env`):

- `SUPABASE_URL` – project URL
- `SUPABASE_ANON_KEY` – anon/public key from Supabase → Settings → API

**Dashboard** (`apps/dashboard/.env.local` or `.env`):

- `NEXT_PUBLIC_SUPABASE_URL` – same as API `SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` – same anon key
- `NEXT_PUBLIC_API_URL` – e.g. `http://localhost:4000` (where the API runs)

**Workers** (local dev: `services/workers/.dev.vars`):

- `SUPABASE_URL` – same as API
- `SUPABASE_SERVICE_ROLE_KEY` – from Supabase → Settings → API → service_role

If any of these are missing or wrong, the API may fail to start (it validates `SUPABASE_URL` and `SUPABASE_ANON_KEY` on boot) or writes may go to a different project.

## 4. Test session creation

1. Start the API: from repo root, `pnpm --filter @autopilot-mode/api dev` (or your start command).
2. Start the dashboard: `pnpm --filter dashboard dev` (or equivalent).
3. Open the dashboard in the browser, sign in (Supabase Auth).
4. Click **Start new session** (Overview quick actions).
5. **Browser:** DevTools → Network → find `POST .../v1/sessions/start`. Status should be **201**.
6. **Supabase:** Table Editor → `autopilot_sessions`. You should see one new row with your `user_id`, `status: active`.

If the request returns 201 but the table is empty in the project you’re viewing, the API is using a **different** `SUPABASE_URL` (see step 1). If the request fails (4xx/5xx), check the response body and API logs.

## 5. RLS and auth

The app uses Row Level Security. The dashboard uses the **anon** key and the user’s **Supabase Auth session** (JWT). So:

- You must be **signed in** in the dashboard for session/approvals/events to load.
- The same Supabase project must be used for Auth (dashboard sign-in) and for the API’s `SUPABASE_URL`, so the same `auth.users` and RLS apply.

## Quick reference

- **Session ID** = `autopilot_sessions.id` (UUID). Needed for Make.com, workers, and API calls that take `session_id`.
- **User UID** = Supabase Auth user id (`auth.users.id`). Shown in Authentication → Users; used as `autopilot_sessions.user_id`.
- If something still doesn’t work, see `docs/SESSION_SETUP.md` (troubleshooting: “I started a session but autopilot_sessions is still empty”) and `docs/SCHEMA_AND_MERGED_DATABASES.md`.
