/**
 * Generate a Next.js landing app from a project spec.
 * Writes to a folder on disk: app/, components/, config files.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ProjectSpec } from "./types.js";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

export function getOutputDir(baseDir: string, spec: ProjectSpec, projectId?: string): string {
  const slugName = slug(spec.name || "landing").slice(0, 30) || "landing";
  const suffix = projectId ? projectId.slice(0, 8) : slugName;
  return join(baseDir, `landing-${suffix}`);
}

export async function generateLanding(
  outputDir: string,
  spec: ProjectSpec
): Promise<void> {
  const name = spec.name || "Product";
  const tagline = spec.tagline || "Build something great.";
  const problem = spec.problem || "";
  const audience = spec.audience || "";
  const features = Array.isArray(spec.features) ? spec.features : [];
  const pricingTier = spec.pricing_tier || "Free to start";
  const launchCopy = spec.launch_copy || "";
  const ctaLaunchBlock =
    launchCopy !== ""
      ? `\n      <p className="max-w-xl mx-auto text-muted-foreground mb-6">\n        ${escapeHtml(launchCopy)}\n      </p>\n      `
      : "";

  await mkdir(outputDir, { recursive: true });
  const appDir = join(outputDir, "app");
  const componentsDir = join(outputDir, "components");
  await mkdir(appDir, { recursive: true });
  await mkdir(componentsDir, { recursive: true });

  const layoutContent = [
    'import type { Metadata } from "next";',
    'import "./globals.css";',
    "",
    "export const metadata: Metadata = {",
    '  title: "' + escapeHtml(name) + '",',
    '  description: "' + escapeHtml(tagline) + '",',
    "};",
    "",
    "export default function RootLayout({",
    "  children,",
    "}: Readonly<{ children: React.ReactNode }>) {",
    "  return (",
    '    <html lang="en">',
    '      <body className="antialiased min-h-screen bg-background text-foreground">{children}</body>',
    "    </html>",
    "  );",
    "}",
    "",
  ].join("\n");
  const pageContent = [
    'import { Hero } from "@/components/Hero";',
    'import { Features } from "@/components/Features";',
    'import { Pricing } from "@/components/Pricing";',
    'import { Cta } from "@/components/Cta";',
    "",
    "export default function Home() {",
    "  return (",
    '    <main className="min-h-screen">',
    "      <Hero />",
    "      <Features />",
    "      <Pricing />",
    "      <Cta />",
    "    </main>",
    "  );",
    "}",
    "",
  ].join("\n");
  const globalsCss = [
    "@tailwind base;",
    "@tailwind components;",
    "@tailwind utilities;",
    "",
    ":root {",
    "  --background: #fafafa;",
    "  --foreground: #171717;",
    "}",
    "",
    "@media (prefers-color-scheme: dark) {",
    "  :root {",
    "    --background: #0a0a0a;",
    "    --foreground: #ededed;",
    "  }",
    "}",
    "",
    "body {",
    "  background: var(--background);",
    "  color: var(--foreground);",
    "}",
    "",
  ].join("\n");
  const heroContent = [
    "export function Hero() {",
    "  return (",
    '    <section className="py-20 px-4 text-center">',
    '      <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">',
    "        " + escapeHtml(name),
    "      </h1>",
    '      <p className="text-xl text-muted-foreground max-w-2xl mx-auto">',
    "        " + escapeHtml(tagline),
    "      </p>",
    "    </section>",
    "  );",
    "}",
    "",
  ].join("\n");
  const pricingContent = [
    "export function Pricing() {",
    "  return (",
    '    <section className="py-16 px-4 border-t bg-muted/30">',
    '      <div className="max-w-2xl mx-auto text-center">',
    '        <h2 className="text-2xl font-semibold mb-4">Pricing</h2>',
    '        <p className="text-lg">' + escapeHtml(pricingTier) + "</p>",
    "      </div>",
    "    </section>",
    "  );",
    "}",
    "",
  ].join("\n");

  const files: Array<[string, string]> = [
    [join(appDir, "layout.tsx"), layoutContent],
    [join(appDir, "page.tsx"), pageContent],
    [join(appDir, "globals.css"), globalsCss],
    [join(componentsDir, "Hero.tsx"), heroContent],
    [
      join(componentsDir, "Features.tsx"),
      [
        "export function Features() {",
        "  const features = " + JSON.stringify(features) + ";",
        "  if (features.length === 0) return null;",
        "  return (",
        '    <section className="py-16 px-4 border-t">',
        '      <div className="max-w-4xl mx-auto">',
        '        <h2 className="text-2xl font-semibold mb-8 text-center">Features</h2>',
        '        <ul className="grid gap-4 md:grid-cols-2 list-disc list-inside">',
        "          {features.map((f, i) => (",
        "            <li key={i}>{f}</li>",
        "          ))}",
        "        </ul>",
        "      </div>",
        "    </section>",
        "  );",
        "}",
        "",
      ].join("\n"),
    ],
    [join(componentsDir, "Pricing.tsx"), pricingContent],
    [
      join(componentsDir, "Cta.tsx"),
      [
        "export function Cta() {",
        "  return (",
        '    <section className="py-20 px-4 border-t text-center">',
        '      <h2 className="text-2xl font-semibold mb-4">Get started</h2>',
        ctaLaunchBlock,
        '      <button className="px-6 py-3 rounded-md bg-foreground text-background font-medium hover:opacity-90">',
        "        Sign up",
        "      </button>",
        "    </section>",
        "  );",
        "}",
        "",
      ].join("\n"),
    ],
    [
      join(outputDir, "package.json"),
      JSON.stringify(
        {
          name: "landing-" + (slug(name).slice(0, 20) || "app"),
          version: "0.0.1",
          private: true,
          scripts: { dev: "next dev --port 3001", build: "next build", start: "next start" },
          dependencies: {
            next: "14.2.18",
            react: "^18.3.1",
            "react-dom": "^18.3.1",
          },
          devDependencies: {
            "@types/node": "^22.10.1",
            "@types/react": "^18.3.12",
            "@types/react-dom": "^18.3.1",
            autoprefixer: "^10.4.20",
            postcss: "^8.4.49",
            tailwindcss: "^3.4.15",
            typescript: "^5.7.2",
          },
        },
        null,
        2
      ) + "\n",
    ],
    [
      join(outputDir, "tailwind.config.ts"),
      [
        'import type { Config } from "tailwindcss";',
        "",
        "const config: Config = {",
        '  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],',
        "  theme: { extend: {} },",
        "  plugins: [],",
        "};",
        "export default config;",
        "",
      ].join("\n"),
    ],
    [
      join(outputDir, "postcss.config.mjs"),
      [
        "/** @type {import('postcss-load-config').Config} */",
        "const config = { plugins: { tailwindcss: {} } };",
        "export default config;",
        "",
      ].join("\n"),
    ],
    [
      join(outputDir, "next.config.mjs"),
      [
        "/** @type {import('next').NextConfig} */",
        "const nextConfig = {};",
        "export default nextConfig;",
        "",
      ].join("\n"),
    ],
  ];
  const tsconfigContent = [
    '{',
    '  "compilerOptions": {',
    '    "target": "ES2017", "lib": ["dom", "dom.iterable", "esnext"],',
    '    "allowJs": true, "skipLibCheck": true, "strict": true, "noEmit": true,',
    '    "esModuleInterop": true, "module": "esnext", "moduleResolution": "bundler",',
    '    "resolveJsonModule": true, "isolatedModules": true, "jsx": "preserve",',
    '    "incremental": true, "plugins": [{ "name": "next" }], "paths": { "@/*": ["./*"] }',
    "  },",
    '  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],',
    '  "exclude": ["node_modules"]',
    "}\n",
  ].join("\n");
  const nextEnvContent =
    "/// <reference types=\"next\" />\n/// <reference types=\"next/image-types/global\" />\n";
  files.push([join(outputDir, "tsconfig.json"), tsconfigContent]);
  files.push([join(outputDir, "next-env.d.ts"), nextEnvContent]);
  files.push([join(outputDir, ".npmrc"), "ignore-workspace=true\n"]);

  for (const [filePath, content] of files) {
    await mkdir(join(filePath, ".."), { recursive: true });
    await writeFile(filePath, content, "utf8");
  }
}
