# Deployment

Deploy Autopilot Mode (dashboard, API, workers) with this checklist. Use the same Supabase project for all services. The repo is **Render**, **Vercel**, and **GitHub** ready: config files and env examples are in place; set secrets in each host's dashboard (never commit real `.env`).

---

## Overview

| Component   | Suggested host      | Build / start |
|------------|---------------------|----------------|
| **Dashboard** | Vercel (or any Node/static host) | `pnpm build` in `apps/dashboard`, then `pnpm start` or export static |
| **API**       | Render, Railway, Fly, or any Node host | `pnpm build` in `services/api`, then `node dist/index.js` |
| **Workers**   | Cloudflare Workers  | `pnpm exec wrangler deploy` from `services/workers` |

**Config files in repo:** `vercel.json` (dashboard), `render.yaml` (API), `env.example` and per-package `.env.example` (see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)).

---

## Vercel (Dashboard)

1. **GitHub:** Push the repo and connect it to Vercel. Set **Root Directory** to the folder that contains `vercel.json` and `apps/dashboard` (e.g. `autopilot-mode` if the repo root is one level up).
2. **Build:** `vercel.json` already sets framework, build command, output directory, and install command. No need to override unless you use a different root.
3. **Env:** In Vercel → Project → Settings → Environment Variables, set **Required:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (your deployed API URL, e.g. `https://autopilot-api.onrender.com`). **Optional:** `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_PLAN`, `NEXT_PUBLIC_STRIPE_PRICING_LINK`.
4. Deploy. Use the Vercel URL as your dashboard URL and set the API's **CORS_ORIGINS** and **DASHBOARD_ORIGIN** to this URL (see Render section).

---

## Render (API)

1. **GitHub:** Connect the same repo to Render. Create a **Blueprint** or **Web Service**; if using the repo's `render.yaml`, set Render's **Root Directory** to the folder that contains `render.yaml` (e.g. `autopilot-mode`).
2. **Build / Start:** `render.yaml` defines one service: build `pnpm install && pnpm build`, start `node services/api/dist/index.js`. Render sets `NODE_ENV=production` and `PORT`.
3. **Env:** In Render → Service → Environment, add (do not commit values): **Required:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`. **Production:** `CORS_ORIGINS` = your dashboard origin(s), e.g. `https://your-app.vercel.app`; `DASHBOARD_ORIGIN` = same (for Slack OAuth); `ENCRYPTION_KEY` (64 hex) if you use Slack token storage (see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)). **Optional:** see `services/api/.env.example`.
4. After deploy, use the Render API URL as `NEXT_PUBLIC_API_URL` in Vercel and in `CORS_ORIGINS` / `DASHBOARD_ORIGIN` on Render.

---

## GitHub (repo and CI)

- **Clone and run locally:** Clone the repo, copy `env.example` and each package's `.env.example` to `.env` (or `.env.local` for the dashboard) in the relevant folders; fill values locally. See [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md).
- **What to commit:** Commit `vercel.json`, `render.yaml`, `env.example`, `apps/dashboard/.env.example`, `services/api/.env.example`, `services/workers/.env.example`, and `.cursor/rules` (if present). Do **not** commit `.env`, `.env.local`, or any file with real secrets. The repo `.gitignore` is set up so these necessary files are **not** ignored (see the "Keep committed" comment at the bottom of `.gitignore`). If you use a global or editor ignore file (e.g. `.cursorignore`), ensure it does **not** ignore `.cursor/`, any `.env.example`, `env.example`, `vercel.json`, `render.yaml`, or `.github/`.
- **Branches:** Use `main` (or `master`) as the default branch; protect it and use PRs for changes. Point Vercel and Render at this branch for production deploys.
- **Optional CI:** Add GitHub Actions under `.github/workflows/` for lint and typecheck (e.g. `pnpm install && pnpm run lint && pnpm run typecheck`) or tests; see root `package.json` scripts.

---

## 1. Dashboard (details)

1. **Repo:** Connect your monorepo to Vercel; set **Root Directory** to the directory that contains `vercel.json` and `apps/dashboard`.
2. **Build:** `vercel.json` provides: Build Command `pnpm install && pnpm --filter @autopilot-mode/dashboard build`, Output Directory `apps/dashboard/.next`, Install Command `pnpm install`. Override only if your repo layout differs.
3. **Env (Vercel → Settings → Environment Variables):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (deployed API URL). Optional: `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_PLAN`, `NEXT_PUBLIC_STRIPE_PRICING_LINK`.
4. Deploy. Your dashboard URL is the Vercel URL (e.g. `https://autopilot.vercel.app`).

---

## 2. API (e.g. Railway / Render / Fly)

1. **Build:** From repo root (or `autopilot-mode`), run `pnpm install && pnpm build`. The API is in `services/api`; ensure workspace packages (`@autopilot-mode/config`, `database`, `types`) are built (root `pnpm build` builds all).
2. **Start:** `node services/api/dist/index.js` (or from `services/api`: `node dist/index.js`). Set **NODE_ENV=production**.
3. **Env:** Set in the host’s env / secrets:
   - **Required:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`; optionally `SUPABASE_SERVICE_ROLE_KEY` for seed/workers.
   - **Production:** `ENCRYPTION_KEY` (64 hex chars) **required** if you use Slack token storage (Settings → Slack). Without it, saving a Slack token returns 503. In production, set `ENCRYPTION_KEY` before allowing users to connect Slack.
   - **CORS:** Set `CORS_ORIGINS` to your dashboard origin(s), e.g. `https://autopilot.vercel.app`. Set `DASHBOARD_ORIGIN` to the same (for Slack OAuth redirect). (If unset, the API allows only localhost.)
   - Optional: `PORT`, `LOG_LEVEL`, `OPENROUTER_API_KEY` (or other LLM keys), `POSTHOG_API_KEY`, `POSTHOG_HOST`, `SENTRY_DSN`, Stripe keys, `VERCEL_DEPLOY_HOOK_URL`, `NOTIFICATION_APPROVAL_FROM_EMAIL`.
4. **Health:** Expose the API publicly. `GET /health` returns 200 when Supabase is reachable; returns 503 with `{ status: "degraded", deps }` when Supabase check fails. Point `NEXT_PUBLIC_API_URL` to this URL.
5. **Rate limiting:** Per-IP limit (default 120 requests/minute). Set `RATE_LIMIT_MAX` to override.
6. **Idempotency:** Approve/reject accept optional `Idempotency-Key` header to avoid double-send on retries.

---

## 3. Workers (Cloudflare)

1. **Deploy:** From repo root, `pnpm --filter @autopilot-mode/workers exec wrangler deploy` (or from `services/workers`: `pnpm exec wrangler deploy`). Ensure workspace packages are built first (`pnpm build` at root).
2. **Secrets:** Set in Cloudflare dashboard or via `wrangler secret put SUPABASE_URL` etc.:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - At least one LLM key: `OPENROUTER_API_KEY` or `OPENAI_API_KEY` or `GROQ_API_KEY` (see [HOW_TO_RUN_WORKERS.md](HOW_TO_RUN_WORKERS.md)).
3. **Make.com:** Use the deployed worker URL (e.g. `https://your-worker.<your-subdomain>.workers.dev/slack/draft`) in your Make.com scenario. No ngrok needed.

---

## 4. CORS (API)

The API allows only `localhost` and `127.0.0.1` by default. For production:

- Set **CORS_ORIGINS** to a comma-separated list of allowed origins, e.g.  
  `https://autopilot.vercel.app,https://app.yourdomain.com`
- The API reads `CORS_ORIGINS` in `services/api/src/app.ts` and allows those origins in addition to localhost.

---

## 5. Env checklist (production)

- [ ] **Supabase:** Same project for dashboard, API, and workers (`SUPABASE_URL`, anon key; service role for API/workers where needed).
- [ ] **Dashboard:** `NEXT_PUBLIC_API_URL` = deployed API URL.
- [ ] **API:** `ENCRYPTION_KEY` set if using Slack token storage; `CORS_ORIGINS` and `DASHBOARD_ORIGIN` set to dashboard origin(s).
- [ ] **Workers:** Supabase + at least one LLM key (see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)).
- [ ] **Optional:** PostHog, Sentry, Stripe, and plan/billing env for upgrade CTA (see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)).

---

## 6. Post-deploy

- Create a session from the dashboard (or `POST /v1/sessions/start` with a valid JWT).
- In Make.com, point the scenario to the deployed worker URL and use the session UUID.
- In Settings, save your Slack bot token and confirm Approvals → Approve works.

For a quick local demo with seed data, see [DEMO_IN_5_MINUTES.md](DEMO_IN_5_MINUTES.md).

---

## 7. Secrets rotation

- **ENCRYPTION_KEY:** Generate a new 64‑hex key:  
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`  
  To rotate: generate new key, set it in env, then have users re-save their Slack token in Settings (old tokens cannot be re-encrypted with the new key). Deploy API with the new `ENCRYPTION_KEY` and document the cutover in your runbook.
- **Slack bot token:** Users can update it anytime in Settings; the API overwrites the stored token for the test workspace.
