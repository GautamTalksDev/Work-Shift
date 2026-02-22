# Environment Variables & How to Get API Keys

This doc lists all API keys and env vars used across Autopilot Mode, with **how to get each key**.

---

## Quick reference: where each key goes

| Service        | Env file                    | Used for                          |
|----------------|-----------------------------|-----------------------------------|
| **API**        | `services/api/.env`         | Supabase, encryption, LLMs, integrations |
| **Workers**    | Wrangler secrets / `.env`   | Slack draft (OpenAI), Supabase    |
| **Dashboard**  | `apps/dashboard/.env.local` | Supabase (public), API URL, optional PostHog/Sentry, Plans, Status, Help |
| **Landing-gen**| `apps/landing-generator`    | `API_URL`, `ACCESS_TOKEN` (optional) |

### Dashboard: Status & support (optional)
- **NEXT_PUBLIC_STATUS_URL** – URL for the "Status" sidebar link. Default: `/status` (in-app page). Can point to e.g. `https://status.yourproduct.com`.
- **NEXT_PUBLIC_SUPPORT_EMAIL** – Email for "Help / Contact support" (opens `mailto:`). If unset, Help links to Docs.

---

## Core (required for minimal run)

### Supabase
- **SUPABASE_URL** – Project URL  
  **Get it:** [supabase.com](https://supabase.com) → Create project → Settings → API → Project URL.
- **SUPABASE_ANON_KEY** – Anonymous (public) key for client.  
  **Get it:** Same → API → anon public.
- **SUPABASE_SERVICE_ROLE_KEY** – Server-only, bypasses RLS.  
  **Get it:** Same → API → service_role (keep secret).

**Important:** The API, dashboard, and workers must all use the **same** Supabase project (same `SUPABASE_URL`). If the API points to a different project, sessions created via "Start new session" will not appear in the dashboard or Table Editor. See [Verifying Supabase](VERIFY_SUPABASE.md).

**Migrations:** For **usage metrics** (Settings → Usage this month) and **session members** (Settings → Team), run the migration `packages/database/migrations/00009_usage_and_session_members.sql` in the Supabase SQL Editor (or your migration runner). Until then, usage and team invite APIs may fail or return empty.

### Encryption (for Slack tokens in API)
- **ENCRYPTION_KEY** – 64 hex chars (32 bytes) for AES-256. **Required in production** if you store Slack tokens.  
  **Get it:** Generate:  
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`  
  **Rotation:** Generate a new key, re-encrypt tokens with the new key (or have users re-save Slack token in Settings), then switch env to the new key. Document the cutover in your runbook.

---

## LLMs & AI (use OpenRouter to reduce cost)

### OpenRouter (recommended: one key, many models)
- **OPENROUTER_API_KEY**  
  **Get it:** [openrouter.ai](https://openrouter.ai) → Keys. Use for Claude, GPT, LLaMA, Mistral, Groq, etc.

### OpenAI (current Slack draft + founder pipeline)
- **OPENAI_API_KEY** – `sk-...`  
  **Get it:** [platform.openai.com](https://platform.openai.com/api-keys).

### Google Gemini (smart summarization, web search, plans)
- **GOOGLE_GEMINI_API_KEY**  
  **Get it:** [aistudio.google.com](https://aistudio.google.com/app/apikey) or Google Cloud → APIs → Gemini API.

### Perplexity (research / SaaS niches)
- **PERPLEXITY_API_KEY**  
  **Get it:** [perplexity.ai](https://www.perplexity.ai/settings/api) (API access).

### Groq (fast inference – Mixtral/LLaMA)
- **GROQ_API_KEY**  
  **Get it:** [console.groq.com](https://console.groq.com/keys).

---

## Voice

### ElevenLabs (voice clone, meetings, Slack audio)
- **ELEVENLABS_API_KEY**  
  **Get it:** [elevenlabs.io](https://elevenlabs.io) → Profile → API Key.

---

## Automation & messaging

### Make.com (Integromat)
- **MAKE_COM_WEBHOOK_URL** or **MAKE_COM_API_TOKEN**  
  **Get it:** [make.com](https://www.make.com) → Scenario → Webhook / HTTP module; or Account → API token.

### Slack
- **SLACK_BOT_TOKEN** (or store per-workspace in DB; see Settings)  
  **Get it:** [api.slack.com/apps](https://api.slack.com/apps) → Create app → OAuth → Bot token (`xoxb-...`). Scopes: `chat:write`, `channels:read`, etc.
- **SLACK_CLIENT_ID**, **SLACK_CLIENT_SECRET** (API) – For Slack OAuth "Connect with Slack" in Settings.  
  **Get it:** [api.slack.com/apps](https://api.slack.com/apps) → Your app → OAuth & Permissions. Redirect URL: `{API_URL}/v1/slack/oauth/callback`. Set **DASHBOARD_ORIGIN** (e.g. `https://your-dashboard.vercel.app`) so the callback can redirect the user back to the dashboard.

---

## Dev & project management

### Jira
- **JIRA_DOMAIN** – e.g. `yourcompany.atlassian.net`  
- **JIRA_EMAIL** – API user email  
- **JIRA_API_TOKEN**  
  **Get it:** [id.atlassian.com](https://id.atlassian.com/manage-profile/security/api-tokens) → Create API token.

### GitHub
- **GITHUB_TOKEN** – Classic or fine-grained  
  **Get it:** [github.com/settings/tokens](https://github.com/settings/tokens). Scopes: `repo`, `workflow`, etc.

### Vercel
- **VERCEL_TOKEN**  
  **Get it:** [vercel.com/account/tokens](https://vercel.com/account/tokens).
- **VERCEL_DEPLOY_HOOK_URL** (API) – Optional. When set, Founder page "Deploy" calls `POST /v1/founder/projects/:id/deploy` to trigger this webhook (e.g. Vercel Deploy Hook). One hook per project or one for all; configure in API `services/api/.env`.

---

## Meetings & calendar

### Zoom
- **ZOOM_ACCOUNT_ID**, **ZOOM_CLIENT_ID**, **ZOOM_CLIENT_SECRET**  
  **Get it:** [marketplace.zoom.us](https://marketplace.zoom.us) → Build App → OAuth / SDK.

### Google Calendar
- **GOOGLE_CALENDAR_CLIENT_ID**, **GOOGLE_CALENDAR_CLIENT_SECRET**, **GOOGLE_CALENDAR_REFRESH_TOKEN**  
  **Get it:** [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth 2.0. Enable Google Calendar API.

---

## Email (optional)

### Gmail (optional – auto email replies)
- **GMAIL_OAUTH_CLIENT_ID**, **GMAIL_OAUTH_CLIENT_SECRET**, **GMAIL_REFRESH_TOKEN**  
  **Get it:** Google Cloud Console → OAuth + Gmail API.

### Resend / MailerSend (transactional)
- **RESEND_API_KEY** or **MAILERSEND_API_KEY**  
  **Get it:** [resend.com](https://resend.com/api-keys) or [mailersend.com](https://www.mailersend.com).
- **NOTIFICATION_APPROVAL_FROM_EMAIL** (API) – Optional. "From" address for approval notification emails (e.g. `notifications@yourdomain.com`). Used by `POST /v1/notifications/notify-new-approval` when sending email to the session owner. Requires **RESEND_API_KEY**.

---

## Payments & billing

### Stripe
- **STRIPE_MODE** – `test` (default) or `live`. **Use `test` for demos** so the API never uses live keys by mistake. Set to `live` only when you intend real charges.
- **STRIPE_SECRET_KEY** – `sk_test_...` (test) or `sk_live_...` (live).  
- **STRIPE_WEBHOOK_SECRET** – `whsec_...` (for events).  
  **Get it:** [dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys) and Webhooks. For demo, use **Test mode** keys only.

### LemonSqueezy
- **LEMONSQUEEZY_API_KEY**, **LEMONSQUEEZY_STORE_ID**  
  **Get it:** [app.lemonsqueezy.com](https://app.lemonsqueezy.com) → Settings → API.

---

## Content & social

### Twitter/X API v2
- **TWITTER_BEARER_TOKEN** (and OAuth 1.0a keys if posting)  
  **Get it:** [developer.twitter.com](https://developer.twitter.com) → Project → Keys (elevated access for posting).

### Reddit
- **REDDIT_CLIENT_ID**, **REDDIT_CLIENT_SECRET**, **REDDIT_REFRESH_TOKEN**  
  **Get it:** [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps) → create app (script).

### HN (Firebase)
- **HN_FIREBASE_*** or use Firebase REST; no official “API key” – use auth as per [Firebase docs](https://firebase.google.com/docs).

---

## Design & assets

### v0.dev / Builder.io / Framer
- **V0_DEV_API_KEY** or **BUILDER_IO_API_KEY** or **FRAMER_API_KEY** (if/when used)  
  **Get it:** Each provider’s dashboard / developer section.

### Canva
- **CANVA_API_KEY**  
  **Get it:** [canva.com/developers](https://www.canva.com/developers).

### Unsplash (optional)
- **UNSPLASH_ACCESS_KEY**  
  **Get it:** [unsplash.com/developers](https://unsplash.com/developers).

### OpenAI DALL·E (optional)
- **OPENAI_API_KEY** (same as above) for image generation.

### Favicon
- No API key; use [favicon.io](https://favicon.io) or similar (no env var).

### Readme.com / GitBook
- **README_API_KEY** or **GITBOOK_API_KEY**  
  **Get it:** Provider’s integration/settings.

---

## Video & collaboration

### Loom
- **LOOM_API_KEY**  
  **Get it:** [loom.com](https://www.loom.com) → Developer / API.

### Daily.co / Liveblocks (WebRTC)
- **DAILY_API_KEY** or **LIVEBLOCKS_SECRET_KEY**  
  **Get it:** [daily.co](https://www.daily.co) or [liveblocks.io](https://liveblocks.io).

---

## Analytics & observability

### Dashboard (browser)
- **NEXT_PUBLIC_POSTHOG_KEY** – PostHog project API key (browser).  
  **Get it:** [posthog.com](https://posthog.com) → Project → Project API key.
- **NEXT_PUBLIC_POSTHOG_HOST** – e.g. `https://app.posthog.com` (optional; default app.posthog.com).
- **NEXT_PUBLIC_SENTRY_DSN** – Sentry DSN for frontend error tracking.  
  **Get it:** [sentry.io](https://sentry.io) → Project → Client keys (DSN). Leave unset to disable.

### API (server)
- **POSTHOG_API_KEY**, **POSTHOG_HOST** (e.g. `https://app.posthog.com`) – server-side PostHog (optional).  
  **Get it:** [posthog.com](https://posthog.com) → Project → API key.
- **SENTRY_DSN** – Sentry DSN for API error tracking.  
  **Get it:** [sentry.io](https://sentry.io) → Project → Client keys (DSN). Leave unset to disable.

---

## Notion (optional)

- **NOTION_API_KEY** (integration token)  
  **Get it:** [notion.so/my-integrations](https://www.notion.so/my-integrations).

---

## Security & production

### CORS & redirects (API)
- **CORS_ORIGINS** – (optional) Comma-separated allowed origins for production.
- **DASHBOARD_ORIGIN** – (optional) Full origin of the dashboard (e.g. `https://app.yourdomain.com`). Used by Slack OAuth callback to redirect the user back after connecting; set when using "Connect with Slack (OAuth)" in Settings.  
  Default is localhost only. Set e.g. `https://your-dashboard.vercel.app,https://app.yourdomain.com` so the browser allows requests from your deployed dashboard. See [DEPLOY.md](DEPLOY.md).

### JWT validation (API)
- The API uses Supabase `auth.getUser(token)` which validates the JWT signature and issuer. Ensure the dashboard uses the **same** Supabase project (same `SUPABASE_URL` and anon key) so JWTs are valid. For multi-tenant or custom auth, add audience/issuer checks to match your Supabase project JWT config.

---

## Plans & billing (dashboard)

- **NEXT_PUBLIC_PLAN** – `free` (default) or `pro`. Shown in Settings → Plans & usage.
- **NEXT_PUBLIC_STRIPE_PRICING_LINK** – URL to your Stripe pricing page. When set, Settings shows an "Upgrade to Pro" CTA.

---

## IndieHackers

- No official API; use Make.com + RSS or scraping; no API key in env.

---

## Pro tip: OpenRouter

Use **OPENROUTER_API_KEY** and route requests to `openrouter.ai` with a model ID (e.g. `anthropic/claude-3`, `openai/gpt-4`, `meta-llama/llama-3`, `groq/llama-3`) to hot-swap providers and reduce cost.

---

## Supabase Edge Functions & Make.com

- **Supabase Edge Functions:** Deploy from Supabase dashboard or CLI; use Supabase env/secrets for keys.
- **Make.com:** Use Catch Hook modules to trigger flows; pass webhook URL or token in env where your API calls Make.

---

## Accomplish / Ollama (local)

- **OLLAMA_BASE_URL** – e.g. `http://localhost:11434` for local Ollama (Mistral 7B etc.). No API key.
