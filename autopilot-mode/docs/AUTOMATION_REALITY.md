# What’s Actually Automated vs What Needs Setup

This doc aligns the Autopilot Mode codebase with an honest picture: what runs with zero human touch, what needs one-time or ongoing setup, and what is human-in-the-loop or demo-only.

**Primary wedge:** AI approval inbox for Slack — approve drafts before they send. Monetization path: Plans & usage in Settings (Stripe pricing link, plan tier). Observability: optional Sentry and PostHog (see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)). Deployment: [DEPLOY.md](DEPLOY.md).

---

## Fully automated (real, no human touch)

| Area | What’s automated | In this repo |
|------|------------------|--------------|
| **AI text generation** | Slack drafts, email drafts, docs, summaries, landing copy, etc. | API + workers generate content; Founder pipeline generates SaaS specs (on button click). |
| **Database & analytics** | Logging, real-time dashboard, metrics | Supabase + dashboard: `events_stream`, `approvals_queue`, `launched_projects`; Live/Approvals/Founder pages update in real time. |
| **Code generation** | Next.js/React, repos, deployment, Stripe setup | Landing generator and similar flows can produce code and deploy (when wired); Founder produces structured specs. |
| **Research / ideas** | SaaS ideas, competition, market research | Founder pipeline: 5 ideas → pick best → structured spec (OpenRouter/OpenAI). |

**Reality:** Once env and workers are configured, AI generates content and the dashboard reflects it. No human needed for the generation step.

---

## Semi-automated (needs setup or triggers)

| Area | Automated part | Manual / setup part |
|------|----------------|---------------------|
| **Slack** | Reading messages, generating responses, creating approval items | Initial OAuth (Settings), webhook/bot setup; you approve/reject in Approvals before send. |
| **Approvals inbox** | Listing, real-time updates, approve/reject API | Items appear only when **workers** (e.g. Slack draft) insert into `approvals_queue`. Run workers + triggers. |
| **Founder projects** | Full AI pipeline (ideas → spec → save) | You click “Generate” in the dashboard; no cron/trigger in repo yet. |
| **Corporate / activities** | Table and UI exist | No worker or trigger in repo yet that fills `corporate_activities`; can be wired later. |

**Reality:** Slack and Approvals are automated once OAuth and workers are running; the “semi” part is initial setup and the fact that **you** approve before actions (e.g. send message) run.

---

## Human-in-the-loop (by design)

| Area | What’s automated | What’s manual |
|------|------------------|---------------|
| **Approvals** | Workers create pending items; UI and API handle list/approve/reject. | **You** approve or reject each item in the dashboard before the action (e.g. Slack send) runs. |
| **Founder** | AI generates ideas and spec; API saves to DB. | **You** click “Generate” and can edit/use the result. |

**Reality:** The system is built for human-in-the-loop where it matters (e.g. sending messages, launching). Not “AI does everything with no human.”

---

## Not in this repo / demo-only

| Area | Reality | Demo option |
|------|--------|-------------|
| **Zoom video presence** | No “AI as video of you”; would need separate/experimental stack. | N/A in this codebase. |
| **Real revenue / paying customers** | No automation that guarantees sales. | Use Stripe test mode; treat revenue as demo. |
| **HN / Reddit virality** | No automation that guarantees front page or upvotes. | Show “submitted” or “posted”; don’t claim virality. |
| **Complex live human interaction** | No full replacement for nuanced Slack/meeting conversation. | Use test workspace / scripted flows for demos. |

**Reality:** This repo does not claim to automate video presence, guaranteed revenue, or virality. Demo those only with clear “test / simulated” framing.

---

## How to describe the system honestly

**You can say:**

- “The AI generates Slack drafts, SaaS specs, and content; I approve what gets sent or shipped in the dashboard.”
- “Approvals and Live views update in real time as workers and the API write to the database.”
- “Founder generates real specs and stores them; deployment and payments can be wired on top.”
- “I’ll demo in a controlled environment (test Slack, test Stripe); every component is real and functional.”

**Avoid claiming:**

- “It’s running my actual job with zero oversight.”
- “It made $X while I slept” (unless it’s clearly test mode or you have real data).
- “It attends video calls as me” or “it went viral on HN” as if guaranteed.

---

## Quick reference: this repo

| Component | Automated? | Notes |
|-----------|------------|--------|
| **Dashboard (Live, Approvals, Founder, Corporate)** | Yes (UI + real-time) | Shows data from DB; Approvals need workers to create items. |
| **API (sessions, events, approvals, founder, settings)** | Yes | All endpoints real; founder runs on your “Generate” click. |
| **Workers (e.g. Slack draft)** | Yes, once running | Create approval items; you approve in dashboard. |
| **Founder pipeline** | Yes (on trigger) | Trigger today = you clicking “Generate”; can add cron/webhook later. |
| **Approvals queue** | Yes (when workers run) | Empty until a worker (or seed) inserts rows; then fully functional. |
| **OAuth / Slack connect** | One-time setup | Do once in Settings; then workers can create Slack-related approvals. |
| **Stripe / revenue** | Not in core repo | Use test mode for demos; don’t claim guaranteed real revenue. |
| **Zoom / video** | Not in repo | Out of scope here. |

---

## What’s missing (gaps) and how to fix them

| Gap | Why it matters | How to fix |
|-----|----------------|------------|
| **Workers not running** | Approvals inbox stays empty. | Run workers: see **[HOW_TO_RUN_WORKERS.md](HOW_TO_RUN_WORKERS.md)**. Or use **seed** for instant demo data. |
| **No approval items** | Dashboard looks dead. | Run `SESSION_ID=your-uuid pnpm seed` (see **scripts/seed-demo.ts**). Or run the Slack draft worker and trigger `POST /slack/draft`. |
| **Founder → code + GitHub + Vercel** | Full “SaaS in one click” not wired. | Founder currently produces specs only. Code gen + push + deploy can be added (landing-generator or similar). |
| **Stripe in Founder flow** | No product creation from specs yet. | Set `STRIPE_MODE=test` and Stripe keys; add a step in Founder or a separate flow that creates products. |
| **Corporate activity filler** | Corporate tab empty. | Seed `corporate_activities` or run workers that insert (e.g. Slack draft already inserts one). |
| **Explicit test mode** | Avoid accidental live Stripe. | API uses `STRIPE_MODE`; default is `test`. See **[ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)**. |
| **TOS / ethics** | Stay safe with Slack, Zoom, Stripe. | See **[TOS_AND_ETHICS.md](TOS_AND_ETHICS.md)**. |

---

For env and API keys, see **[ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)**. For creating a session, see **[SESSION_SETUP.md](SESSION_SETUP.md)**. For a fast live demo, see **[DEMO_IN_5_MINUTES.md](DEMO_IN_5_MINUTES.md)**.
