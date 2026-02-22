/**
 * Wrapper for `pnpm dev` so that Ctrl+C exits with code 0.
 * Without this, pnpm reports "Failed" for each package when you stop the dev servers.
 */
import { spawn } from "child_process";

const child = spawn(
  "pnpm",
  [
    "--filter", "./apps/*",
    "--filter", "./services/*",
    "--parallel",
    "run",
    "dev",
  ],
  {
    stdio: "inherit",
    shell: true,
  }
);

function shutdown(signal) {
  child.kill(signal || "SIGTERM");
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

child.on("exit", (code, signal) => {
  if (signal) {
    process.exit(0);
  }
  process.exit(code ?? 0);
});
