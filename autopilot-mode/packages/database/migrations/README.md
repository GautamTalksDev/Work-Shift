# Database migrations

**One-file option (Supabase SQL Editor):** Run **`RUN_ALL_IDEMPOTENT.sql`** once. It is idempotent (safe if tables/policies already exist; uses `DROP POLICY IF EXISTS` then `CREATE POLICY`, and only adds to realtime publication when needed). Supabase may show a “destructive operation” warning because of `DROP POLICY`—confirm and run.

Otherwise apply the numbered files in order:

1. **00001_initial_schema.sql** – Tables, FKs, indexes, `updated_at` trigger
2. **00002_rls_policies.sql** – RLS and policies (authenticated CRUD by `user_id`; service role bypasses RLS)
3. **00003_realtime_events_stream.sql** – Realtime publication for `events_stream`
4. **00004_approvals_rename_columns.sql** – approvals_queue: `item_type`→`action_type`, `item_payload`→`action_payload`; approvals_decisions: `comment`→`reason`
5. **00005_realtime_approvals_queue.sql** – Realtime publication for `approvals_queue`
6. **00006_message_templates.sql** – `message_templates` table (category, name, content) for AI style prompts
7. **00007_slack_workspace_tokens.sql** – `slack_workspace_tokens` table (per-user encrypted Slack bot tokens; test workspace only)

## How to run

**Option A – Supabase CLI (recommended)**  
From repo root with Supabase linked:

```bash
# Copy migrations into Supabase project (if not already there)
cp -r packages/database/migrations/* supabase/migrations/
pnpm supabase db push
```

**Option B – Dashboard**  
In Supabase Dashboard → SQL Editor, run each file in order.

**Option C – Direct `psql`**  
If you have the DB connection string:

```bash
psql "$DATABASE_URL" -f packages/database/migrations/00001_initial_schema.sql
psql "$DATABASE_URL" -f packages/database/migrations/00002_rls_policies.sql
psql "$DATABASE_URL" -f packages/database/migrations/00003_realtime_events_stream.sql
psql "$DATABASE_URL" -f packages/database/migrations/00004_approvals_rename_columns.sql
psql "$DATABASE_URL" -f packages/database/migrations/00005_realtime_approvals_queue.sql
psql "$DATABASE_URL" -f packages/database/migrations/00006_message_templates.sql
psql "$DATABASE_URL" -f packages/database/migrations/00007_slack_workspace_tokens.sql
```

Running the realtime migration a second time will error if the table is already in the publication; safe to skip in that case.
