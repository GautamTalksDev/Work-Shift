#!/usr/bin/env node
/**
 * CLI: pnpm gen:landing --projectId=<uuid>
 * Fetches project spec from API and generates a Next.js landing app to disk.
 * Optional: --spec=./path/to/spec.json to use a local file instead.
 * Optional: --output=./output to set base output directory (default: ./output).
 * Optional: --preview to run pnpm install && pnpm dev in the generated folder (requires shell).
 */

import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { ProjectSpec } from "./types.js";
import { generateLanding, getOutputDir } from "./generator.js";

const DEFAULT_OUTPUT_BASE = "output";
const DEFAULT_API_URL = process.env["API_URL"] ?? "http://localhost:4000";

function parseArgs(): {
  projectId: string | null;
  specPath: string | null;
  outputBase: string;
  preview: boolean;
} {
  let projectId: string | null = null;
  let specPath: string | null = null;
  let outputBase = DEFAULT_OUTPUT_BASE;
  let preview = false;

  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--projectId=")) {
      projectId = arg.slice("--projectId=".length).trim() || null;
    } else if (arg.startsWith("--spec=")) {
      specPath = arg.slice("--spec=".length).trim() || null;
    } else if (arg.startsWith("--output=")) {
      outputBase = arg.slice("--output=".length).trim() || DEFAULT_OUTPUT_BASE;
    } else if (arg === "--preview") {
      preview = true;
    }
  }

  return { projectId, specPath, outputBase, preview };
}

async function fetchProjectFromApi(projectId: string): Promise<{
  id: string;
  name: string;
  payload: ProjectSpec & { status?: string; social_metrics?: unknown };
}> {
  const apiUrl = (process.env["API_URL"] ?? DEFAULT_API_URL).replace(/\/$/, "");
  const token = process.env["ACCESS_TOKEN"];
  if (!token) {
    throw new Error(
      "ACCESS_TOKEN is required when using --projectId. Set it in env or use --spec=./spec.json instead."
    );
  }
  const res = await fetch(`${apiUrl}/v1/founder/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body["error"] ?? `API ${res.status}`);
  }
  return res.json() as Promise<{
    id: string;
    name: string;
    payload: ProjectSpec & { status?: string; social_metrics?: unknown };
  }>;
}

function extractSpec(payload: unknown): ProjectSpec {
  const p = payload as Record<string, unknown> | null;
  if (!p || typeof p !== "object") {
    throw new Error("Invalid spec: payload must be an object");
  }
  return {
    name: typeof p["name"] === "string" ? p["name"] : "Product",
    tagline: typeof p["tagline"] === "string" ? p["tagline"] : undefined,
    problem: typeof p["problem"] === "string" ? p["problem"] : undefined,
    audience: typeof p["audience"] === "string" ? p["audience"] : undefined,
    features: Array.isArray(p["features"]) ? (p["features"] as string[]) : undefined,
    pricing_tier: typeof p["pricing_tier"] === "string" ? p["pricing_tier"] : undefined,
    launch_copy: typeof p["launch_copy"] === "string" ? p["launch_copy"] : undefined,
  };
}

async function loadSpecFromFile(specPath: string): Promise<ProjectSpec> {
  const abs = pathToFileURL(specPath).href;
  const content = await readFile(specPath, "utf8");
  const data = JSON.parse(content) as unknown;
  if (data && typeof data === "object" && "name" in data) {
    return extractSpec(data);
  }
  if (data && typeof data === "object" && "payload" in data) {
    return extractSpec((data as { payload: unknown }).payload);
  }
  throw new Error("Spec file must contain { name, tagline?, ... } or { payload: { name, ... } }");
}

async function main(): Promise<void> {
  const { projectId, specPath, outputBase, preview } = parseArgs();

  let spec: ProjectSpec;
  let resolvedProjectId: string | undefined;

  if (specPath) {
    spec = await loadSpecFromFile(specPath);
    resolvedProjectId = undefined;
  } else if (projectId) {
    const project = await fetchProjectFromApi(projectId);
    const payloadSpec = extractSpec(project.payload);
    spec = { ...payloadSpec, name: project.name };
    resolvedProjectId = project.id;
  } else {
    console.error("Usage: pnpm gen:landing --projectId=<uuid>");
    console.error("   or: pnpm gen:landing --spec=./spec.json");
    console.error("Optional: --output=./output  --preview");
    process.exit(1);
  }

  const outputDir = getOutputDir(outputBase, spec, resolvedProjectId);
  await generateLanding(outputDir, spec);

  console.log("Generated:", outputDir);
  console.log("");
  console.log("Preview locally:");
  console.log(`  cd ${outputDir}`);
  console.log("  pnpm install");
  console.log("  pnpm dev");
  console.log("");

  if (preview) {
    const { spawn } = await import("node:child_process");
    const isWindows = process.platform === "win32";
    console.log("Running install and dev...");
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        isWindows ? "pnpm.cmd" : "pnpm",
        ["install"],
        { cwd: outputDir, stdio: "inherit", shell: isWindows }
      );
      child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`pnpm install exited ${code}`))));
    });
    const dev = spawn(isWindows ? "pnpm.cmd" : "pnpm", ["dev"], {
      cwd: outputDir,
      stdio: "inherit",
      shell: isWindows,
    });
    console.log("Dev server starting. Ctrl+C to stop.");
    dev.on("close", (code) => process.exit(code ?? 0));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
