# Schema and merged databases

## What the Autopilot app uses

The app and migration **only** use these 8 tables:

| Table | Purpose |
|-------|---------|
| `autopilot_sessions` | User sessions (start/pause/end) |
| `corporate_activities` | Activities per session |
| `launched_projects` | Projects per session |
| `events_stream` | Event log (realtime) |
| `approvals_queue` | Approval items per session |
| `approvals_decisions` | Approve/reject decisions |
| `message_templates` | Example messages for AI |
| `slack_workspace_tokens` | Encrypted Slack tokens per user |

They are defined in `packages/database/migrations/RUN_ALL_IDEMPOTENT.sql`. The app does **not** read or write any other tables.

## If you see extra tables (e.g. after a merge)

You may see more tables in the same Supabase project, for example:

- **`profiles`** – often from a Supabase starter (e.g. id, email). Not used by Autopilot.
- **`workspaces`** – e.g. id, name, stripe_customer_id, stripe_subscription_id. Not used by Autopilot.
- **`workspace_members`** – e.g. user_id, workspace_id, role. Not used by Autopilot.

Those usually come from **another app or template** (e.g. workspace/billing). Your schema is not “wrong”: the relationships in your ERD can be consistent. The point is that **Autopilot only cares about the 8 tables above**.

## How to “correct” a merged database

- **Option A – Do nothing**  
  Leave the extra tables. They don’t break Autopilot. Use them from another app or remove them later.

- **Option B – Autopilot-only project**  
  If this Supabase project should only serve Autopilot, you can drop the tables you don’t need (e.g. `workspace_members`, `workspaces`, `profiles`).  
  **Warning:** Only drop them if no other app or dashboard uses them. Prefer dropping in a clone/backup first.

- **Option C – Same project, two apps**  
  Keep both sets of tables. Ensure both apps use the same `SUPABASE_URL` and the right keys; RLS and FKs are per table, so Autopilot and the other app can coexist.

## Consistency with the migration

- **Foreign keys:** Your schema matches the migration for the 8 Autopilot tables (e.g. `autopilot_sessions.user_id` → `auth.users.id`, session-scoped tables → `autopilot_sessions.id`).  
- **`slack_workspace_tokens.workspace_id`:** In the migration it is `text` with **no** FK to `workspaces`. So it is intentionally a loose identifier (e.g. Slack workspace id or `'test'`), not a link to `public.workspaces`. If you have a `workspaces` table from another app, that’s separate.

If you want a single source of truth for the Autopilot schema, run or re-run `packages/database/migrations/RUN_ALL_IDEMPOTENT.sql` in the Supabase SQL Editor; it is idempotent and won’t drop your data.
