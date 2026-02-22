# autopilot-mode

Production-ready pnpm monorepo: **AI approval inbox for Slack** — approve drafts before they send. Next.js dashboard, Fastify API, Cloudflare Workers, and shared packages.

## Structure

```
autopilot-mode/
├── apps/
│   └── dashboard/       # Next.js 14 App Router, TypeScript, Tailwind
├── services/
│   ├── api/             # Node/TS REST API (Fastify)
│   └── workers/         # Cloudflare Workers (TS)
├── packages/
│   ├── config/          # Env + shared config
│   ├── database/        # Supabase client + types
│   └── types/           # Shared types
├── tsconfig.base.json   # Shared TypeScript base
├── eslint.config.js
├── .prettierrc
└── pnpm-workspace.yaml
```

## What’s automated vs what needs setup

- **[docs/AUTOMATION_REALITY.md](docs/AUTOMATION_REALITY.md)** — What’s fully automated, semi-automated, human-in-the-loop, or demo-only.
- **[docs/DEMO_IN_5_MINUTES.md](docs/DEMO_IN_5_MINUTES.md)** — Get a working demo with seed data in a few steps.
- **[docs/HOW_TO_RUN_WORKERS.md](docs/HOW_TO_RUN_WORKERS.md)** — Run the Slack draft worker so approval items appear.
- **[docs/TOS_AND_ETHICS.md](docs/TOS_AND_ETHICS.md)** — Safe use, test mode, and platform ToS (Slack, Zoom, Stripe).

## Prerequisites

- **Node.js** 20+
- **pnpm** 9.x (`npm install -g pnpm`)

## Local setup

1. **Clone and install**

   ```bash
   cd autopilot-mode
   pnpm install
   ```

2. **Env files and API keys**

   Copy example env files and fill as needed. For a full list of API keys and **how to get each one**, see **[docs/ENV_AND_API_KEYS.md](docs/ENV_AND_API_KEYS.md)**. A master reference with all placeholders is at **`env.example`** in the repo root.

   ```bash
   cp apps/dashboard/.env.example apps/dashboard/.env.local
   cp services/api/.env.example services/api/.env
   cp services/workers/.env.example services/workers/.env
   ```

3. **Build packages (required before running API or Workers if they use workspace packages)**

   ```bash
   pnpm build
   ```

4. **Run all dev servers**

   ```bash
   pnpm dev
   ```

   This starts in parallel (only apps and services; run `pnpm build` first so the API can resolve workspace packages):

   - **Dashboard:** http://localhost:3000  
   - **API:** http://localhost:4000 (or next free port if 4000 is in use) — e.g. `GET /health`  
   - **Workers:** http://localhost:8787 — e.g. `GET /health`  

   To run a single app/service:

   ```bash
   pnpm --filter @autopilot-mode/dashboard dev
   pnpm --filter @autopilot-mode/api dev
   pnpm --filter @autopilot-mode/workers dev
   ```

## Scripts

| Script       | Description                          |
| ------------ | ------------------------------------ |
| `pnpm dev`   | Run all dev servers / watchers       |
| `pnpm dev:api` | Run API only (port 4000)          |
| `pnpm build` | Build all packages, apps, and services |
| `pnpm seed`  | Seed demo data (set `SESSION_ID` to your session UUID; see [DEMO_IN_5_MINUTES](docs/DEMO_IN_5_MINUTES.md)) |
| `pnpm --filter @autopilot-mode/api test` | API route tests (Vitest)       |
| `pnpm --filter @autopilot-mode/dashboard e2e` | E2E tests (Playwright; run dashboard dev first or set PLAYWRIGHT_BASE_URL) |
| `pnpm lint`  | Lint all workspaces                  |
| `pnpm typecheck` | Type-check all workspaces        |
| `pnpm format`    | Format with Prettier             |
| `pnpm format:check` | Check Prettier formatting     |

## Deployment, security, observability

- **[docs/DEPLOY.md](docs/DEPLOY.md)** — Deploy dashboard (e.g. Vercel), API (e.g. Railway), workers (Cloudflare). CORS, rate limiting, idempotency.
- **Security:** JWT validated via Supabase `auth.getUser`. Set `CORS_ORIGINS` in production. `ENCRYPTION_KEY` required for Slack token storage; see [ENV_AND_API_KEYS.md](docs/ENV_AND_API_KEYS.md).
- **Observability:** Optional Sentry (dashboard: `NEXT_PUBLIC_SENTRY_DSN`; API: `SENTRY_DSN`) and PostHog (dashboard: `NEXT_PUBLIC_POSTHOG_KEY`; API: `POSTHOG_API_KEY`). See [ENV_AND_API_KEYS.md](docs/ENV_AND_API_KEYS.md).

## Monetization

- **Plans & usage:** Dashboard Settings → Plans & usage. Set `NEXT_PUBLIC_PLAN` (free/pro) and `NEXT_PUBLIC_STRIPE_PRICING_LINK` to show upgrade CTA. Stripe keys and webhooks in API for future billing.

## Tooling

- **TypeScript:** shared base in `tsconfig.base.json`; each package/app extends it.
- **ESLint:** root `eslint.config.js` (TypeScript); Next.js app uses `next lint`.
- **Prettier:** root `.prettierrc` and `.prettierignore`.

Product focus: **one wedge** — AI approval inbox (Slack drafts → Approvals → approve before send). Founder (idea → spec → landing) and Live/Corporate support the same workflow.
