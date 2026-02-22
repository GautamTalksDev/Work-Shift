# Landing Generator

Generate a Next.js landing page from a founder project spec. Output is a folder on disk (no deployment).

## Usage

### From project ID (API)

Fetches the project spec from the API. Requires `API_URL` and `ACCESS_TOKEN` (user JWT) in env.

```bash
pnpm gen:landing --projectId=<uuid>
```

### From a local spec file

```bash
pnpm gen:landing --spec=./spec.json
```

### Options

- `--output=./output` – Base directory for the generated app (default: `output`).
- `--preview` – Run `pnpm install` and `pnpm dev` in the generated folder after generation.

## Output

A Next.js app is written to `<output>/landing-<suffix>/`:

- `app/page.tsx`, `app/layout.tsx`, `app/globals.css`
- `components/Hero.tsx`, `Features.tsx`, `Pricing.tsx`, `Cta.tsx`
- `package.json`, `tailwind.config.ts`, `postcss.config.mjs`, `next.config.mjs`, `tsconfig.json`, `next-env.d.ts`

Spec fields: `name`, `tagline`, `problem`, `audience`, `features[]`, `pricing_tier`, `launch_copy`.

## Preview locally

After generation (the generated folder includes `.npmrc` so `pnpm install` runs standalone inside the monorepo):

```bash
cd output/landing-<suffix>
pnpm install
pnpm dev
```

Dev server runs on port 3001. If `pnpm install` doesn’t create `node_modules` (e.g. repo root is a pnpm workspace), run `pnpm install --ignore-workspace` then `pnpm dev`.
