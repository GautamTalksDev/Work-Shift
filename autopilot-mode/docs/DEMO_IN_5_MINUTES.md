# Demo in 5 Minutes (No Setup Pain)

Get a working, presentable dashboard with live-looking data in a few steps.

## 1. Clone and install

```bash
git clone <your-repo-url>
cd autopilot-mode
pnpm install
pnpm build
```

## 2. Env: minimal keys

Copy env and fill **only** what’s needed for a local demo:

```bash
cp apps/dashboard/.env.example apps/dashboard/.env.local
cp services/api/.env.example services/api/.env
```

In **`apps/dashboard/.env.local`** (or `.env`):

- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL  
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key  
- `NEXT_PUBLIC_API_URL` — `http://localhost:4000`

In **`services/api/.env`**:

- `SUPABASE_URL` — same Supabase URL  
- `SUPABASE_ANON_KEY` — same anon key (or use service role for workers/seed)  
- `OPENROUTER_API_KEY` — free at [console.openrouter.ai](https://openrouter.ai) (for Founder “Generate”)

Optional for demo: `SUPABASE_SERVICE_ROLE_KEY` (needed for `pnpm seed`).

Full list: **[ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)**.

## 3. Database schema

In **Supabase** → **SQL Editor**, run the migrations (e.g. paste contents of `packages/database/migrations/RUN_ALL_IDEMPOTENT.sql`) and run it. That creates `autopilot_sessions`, `approvals_queue`, `events_stream`, etc.

## 4. Create a session

In **Supabase** → **Authentication** → **Users**: copy your user UUID.

Then in **SQL Editor**:

```sql
INSERT INTO public.autopilot_sessions (user_id, status, name)
VALUES ('YOUR_USER_UUID', 'active', 'Default');
```

Copy the **session `id`** (UUID) that was inserted — you’ll use it for the seed.

(Alternatively, use the API: `POST /v1/sessions/start` with your Bearer token; see **[SESSION_SETUP.md](SESSION_SETUP.md)**.)

## 5. Start API and dashboard

From repo root:

```bash
pnpm dev:api
```

In a second terminal:

```bash
pnpm --filter @autopilot-mode/dashboard dev
```

- Dashboard: http://localhost:3000  
- API: http://localhost:4000  

Sign in to the dashboard (Supabase Auth). You should see your session and empty Live/Approvals/Founder.

## 6. Seed demo data (instant “live” look)

In a third terminal (or after you have a session ID from step 4):

```bash
SESSION_ID=your-session-uuid-from-step-4 pnpm seed
```

Use the **session UUID** from `autopilot_sessions`, not the user UUID. If you don’t have `SUPABASE_SERVICE_ROLE_KEY` in `services/api/.env`, the seed script may need it (or run the SQL from **scripts/seed-demo.ts** manually in Supabase with the same session_id).

Then refresh the dashboard:

- **Approvals** — several pending Slack-style items; you can Approve/Reject.  
- **Live** — a couple of events.  
- **Founder** — click **Generate** to get a real AI-generated spec (uses OpenRouter).

## 7. Done

You now have:

- A working dashboard with session and real-time UI  
- Approval items to approve/reject  
- Founder tab that generates real specs  
- Honest demo: seed data + one-click Generate

For what’s automated vs human-in-the-loop, see **[AUTOMATION_REALITY.md](AUTOMATION_REALITY.md)**. For running the workers that create approvals from Slack, see **[HOW_TO_RUN_WORKERS.md](HOW_TO_RUN_WORKERS.md)**.
