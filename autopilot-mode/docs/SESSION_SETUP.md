# How to Create an Autopilot Session

The Live, Approvals, Corporate, and Founder dashboard pages need at least one **session** for the logged-in user. Sessions are stored in `autopilot_sessions` in Supabase.

## Why is `autopilot_sessions` empty?

Rows are **only created when you start a session** (via the API or the dashboard). The Supabase **Authentication** tab shows **users** (User UID), not sessions. So the table stays empty until you create a session using one of the options below.

## Where is the session ID?

- **User UID** = your Supabase Auth user id (in **Authentication → Users**). That identifies *you*.
- **Session ID** = `autopilot_sessions.id` (a UUID). It is created when you start a session. You need it for Make.com, the worker, and API calls that take `session_id`.

**To get a session ID:** Start a session (see below), then either copy it from the dashboard (Overview → session badge or URL) or from **Table Editor → autopilot_sessions** → column **`id`**.

For a full checklist (same project, migration, env, test), see **[Verifying Supabase](VERIFY_SUPABASE.md)**.

## Option 1: API

Call the API with the user’s Supabase access token:

```bash
curl -X POST "https://YOUR_API_URL/v1/sessions/start" \
  -H "Authorization: Bearer YOUR_SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

Replace `YOUR_API_URL` with your API base URL (e.g. `http://localhost:3001`) and `YOUR_SUPABASE_ACCESS_TOKEN` with the Supabase JWT (e.g. from `session.access_token` in the dashboard after sign-in).

## Option 2: Supabase (manual)

1. In Supabase Dashboard → **Table Editor** → `autopilot_sessions`.
2. **Insert row** with:
   - `user_id`: the Supabase Auth user id (UUID) of the account you use in the dashboard (e.g. from **Authentication** → **Users**).
   - `status`: `active` (or `paused` / `ended`).
   - `name`: optional (e.g. `"Default"`).
   - `created_at` / `updated_at`: can use defaults.

Or via SQL:

```sql
INSERT INTO public.autopilot_sessions (user_id, status, name)
VALUES ('YOUR_USER_UUID', 'active', 'Default');
```

After a session exists, the dashboard will show it as the “current” session and load events, approvals, and projects for that session.

---

## Troubleshooting: "I started a session but autopilot_sessions is still empty"

1. **Same Supabase project**  
   The **API** creates the row using `SUPABASE_URL` from `services/api/.env`. The **dashboard** and the **Supabase Table Editor** you open in the browser use your project's URL.  
   If the API's `SUPABASE_URL` points to a **different** Supabase project than the one you're viewing in the dashboard, the new row will exist in the API's project and the table you're looking at will stay empty.  
   **Check:** In `services/api/.env`, `SUPABASE_URL` must be the **same** as the project URL you use in the dashboard (and in Supabase Studio). For example: `https://xxxxx.supabase.co` in both places.

2. **API running and reachable**  
   "Start new session" calls `POST <NEXT_PUBLIC_API_URL>/v1/sessions/start` (e.g. `http://localhost:4000/v1/sessions/start`). If the API isn't running or the URL is wrong, the request fails and no row is created.  
   **Check:** In the dashboard, open DevTools → **Network**, click **Start new session**, and find the request to `/v1/sessions/start`. If it returns **201**, the API created a session (in the project the API uses). If you see **4xx/5xx** or the request never fires, fix the API URL or CORS/auth.

3. **Error message on the dashboard**  
   If the start request fails, the UI may show an error near the button (e.g. "Failed to start session" or "Can't reach the API..."). If you see that, fix the reported error first.
