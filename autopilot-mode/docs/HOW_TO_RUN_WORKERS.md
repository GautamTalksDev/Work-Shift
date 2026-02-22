# How to Run the Workers

Workers create approval items (e.g. Slack drafts) and activities. Without them running, the Approvals inbox stays empty unless you seed demo data.

## Where the workers live

- **Location:** `services/workers/` (Cloudflare Workers)
- **Entry:** `services/workers/src/index.ts` — HTTP handler
- **Slack draft:** `POST /slack/draft` — accepts `{ session_id, message, channel, sender }`, calls AI, inserts into `approvals_queue` and `corporate_activities`

## Run workers locally

1. **Build workspace** (so workers can resolve `@autopilot-mode/database`, etc.):

   ```bash
   pnpm build
   ```

2. **Set secrets / env for Wrangler**

   In `services/workers/` create `.dev.vars` (copy from `.dev.vars.example`). The worker uses the **first** available AI key for Slack drafts (avoids Gemini 429 quota if you set OpenRouter or Groq first):

   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   # Slack draft AI – set at least one (priority: OpenRouter → Groq → Gemini → OpenAI)
   OPENROUTER_API_KEY=...   # free models at https://openrouter.ai/keys — recommended
   # GROQ_API_KEY=gsk_...   # free tier at https://console.groq.com/keys
   # GOOGLE_GEMINI_API_KEY=...   # free, can hit 429 quota
   # OPENAI_API_KEY=sk-...       # paid
   ```

   Use the same Supabase values as in `services/api/.env`. To avoid "quota exceeded" (429) with Gemini, set **OPENROUTER_API_KEY** or **GROQ_API_KEY** in `.dev.vars`.

3. **Start the worker**

   From repo root:

   ```bash
   pnpm --filter @autopilot-mode/workers dev
   ```

   Or from `services/workers/`:

   ```bash
   cd services/workers
   pnpm dev
   ```

   This runs `wrangler dev` and serves the worker (e.g. http://localhost:8787).

4. **Trigger a Slack draft** (so an approval appears)

   You need something to call the worker. For example, with a valid `session_id` (UUID from your `autopilot_sessions` table):

   ```bash
   curl -X POST http://localhost:8787/slack/draft \
     -H "Content-Type: application/json" \
     -d '{"session_id":"YOUR_SESSION_UUID","message":"Can you review the doc?","channel":"#general","sender":"Sarah"}'
   ```

   Then refresh the **Approvals** page — you should see a new pending item.

## Deploy workers (Cloudflare)

1. In `services/workers/`, set Wrangler secrets:

   ```bash
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put OPENROUTER_API_KEY
   # or: GROQ_API_KEY, GOOGLE_GEMINI_API_KEY, OPENAI_API_KEY
   ```

2. Deploy:

   ```bash
   pnpm --filter @autopilot-mode/workers deploy
   ```

3. Point your Slack app (or cron/webhook) at the deployed URL, e.g. `https://your-worker.your-subdomain.workers.dev/slack/draft`.

## No worker = empty Approvals

If you don’t run or deploy the worker, nothing will call `POST /slack/draft`, so no rows are inserted into `approvals_queue`. To get a full inbox for demos without running Slack, use **seed data**:

```bash
SESSION_ID=your-session-uuid pnpm seed
```

See **[DEMO_IN_5_MINUTES.md](DEMO_IN_5_MINUTES.md)** and **scripts/seed-demo.ts**.
