/**
 * Load .env from this package dir then run tsx. Ensures env is loaded even when
 * pnpm runs from workspace root.
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageDir = path.join(__dirname, "..");
const envPath = path.join(packageDir, ".env");

dotenv.config({ path: envPath });
console.warn("[api] Loaded .env from", envPath);

const child = spawn("npx", ["tsx", "watch", "src/index.ts"], {
  cwd: packageDir,
  stdio: "inherit",
  shell: true,
  env: { ...process.env },
});
child.on("exit", (code) => process.exit(code ?? 0));
