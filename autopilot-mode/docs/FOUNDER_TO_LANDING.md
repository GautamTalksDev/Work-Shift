# Founder → Landing page flow

Turn a Founder project spec into a Next.js landing page, then optionally preview or deploy.

---

## Flow

1. **Founder** (dashboard) → Generate a project spec (name, tagline, problem, audience, features, pricing, launch copy).
2. **Generate landing** → From the Founder page, use **Generate landing** on a project to get the CLI command or **Download spec** to get a JSON file.
3. **Run the generator** (from repo root):
   - **Option A – by project ID** (requires API + token):
     ```bash
     cd autopilot-mode
     API_URL=http://localhost:4000 ACCESS_TOKEN=<your-jwt> pnpm --filter @autopilot-mode/landing-generator gen:landing --projectId=<project-uuid>
     ```
   - **Option B – by spec file** (no API):
     ```bash
     pnpm --filter @autopilot-mode/landing-generator gen:landing --spec=./downloaded-spec.json
     ```
4. **Preview** → In the generated folder (e.g. `apps/landing-generator/output/landing-<suffix>/`):
   ```bash
   cd output/landing-<suffix>
   pnpm install
   pnpm dev
   ```
   Dev server runs on port 3001.

5. **Deploy** (optional) → Use the **Deploy** button on the Founder page (per project) to trigger a Vercel deploy hook, or deploy the generated folder manually to Vercel/Netlify. The button calls `POST /v1/founder/projects/:id/deploy`; set **VERCEL_DEPLOY_HOOK_URL** in the API env (see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)).

---

## Dashboard actions

- **Generate landing** – Copies the CLI command (with your project ID) to the clipboard. Paste in a terminal where the API is reachable and you have a JWT (e.g. from dashboard auth).
- **Download spec** – Downloads the project as `spec-<project-id>.json`. Use with `--spec=./spec-<id>.json` so you don’t need the API or a token.
- **Create Stripe product** – Creates a Stripe product (and optional price) from the project spec. Requires API Stripe keys; use test mode for demos.
- **Deploy** – Triggers the API deploy hook (e.g. Vercel). Requires **VERCEL_DEPLOY_HOOK_URL** in the API.

---

## Audit log

Approval decisions (who approved/rejected what, when) are stored in `approvals_decisions`. View them in the dashboard under **Approvals → View history**. API: `GET /v1/audit-log?session_id=<uuid>&limit=50` (optional: `from`, `to`, `action_type`).

---

## Session switcher

The dashboard supports multiple sessions. Use the **Session** dropdown in the sidebar (when expanded) to switch context. Approvals, Live, Founder, Corporate, and Overview are scoped to the selected session. The selection is persisted in localStorage.

---

## Status and Help

- **Status** — Sidebar link goes to `NEXT_PUBLIC_STATUS_URL` (default: in-app `/status`). Set to an external status page if you use one.
- **Help** — Opens `mailto:NEXT_PUBLIC_SUPPORT_EMAIL` or falls back to Docs. Set `NEXT_PUBLIC_SUPPORT_EMAIL` for contact support.

---

## Create Stripe product

From the Founder page, use **Create Stripe product** on a project to create a Stripe product (and optional price) from the spec. Use Stripe test mode for demos; see [ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md) and [TOS_AND_ETHICS.md](TOS_AND_ETHICS.md).
