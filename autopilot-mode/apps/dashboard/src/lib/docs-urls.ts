/**
 * In-app doc links. Use base URL from env for hosted docs, or relative paths for /docs page.
 * NEXT_PUBLIC_DOCS_BASE_URL can point to GitHub (e.g. https://github.com/org/repo/blob/main/autopilot-mode/docs).
 */
const BASE =
  typeof process.env["NEXT_PUBLIC_DOCS_BASE_URL"] === "string" &&
  process.env["NEXT_PUBLIC_DOCS_BASE_URL"].trim() !== ""
    ? process.env["NEXT_PUBLIC_DOCS_BASE_URL"].replace(/\/$/, "")
    : null;

export const DOCS = {
  demo: BASE ? `${BASE}/DEMO_IN_5_MINUTES.md` : "/docs?doc=demo",
  makeAndSlack: BASE ? `${BASE}/MAKE_AND_SLACK_INTEGRATION.md` : "/docs?doc=make-slack",
  howToRunWorkers: BASE ? `${BASE}/HOW_TO_RUN_WORKERS.md` : "/docs?doc=workers",
  founderToLanding: BASE ? `${BASE}/FOUNDER_TO_LANDING.md` : "/docs?doc=founder",
} as const;

/** Status page URL (e.g. status.yourproduct.com). Set NEXT_PUBLIC_STATUS_URL or use in-app /status. */
export const STATUS_URL =
  typeof process.env["NEXT_PUBLIC_STATUS_URL"] === "string" &&
  process.env["NEXT_PUBLIC_STATUS_URL"].trim() !== ""
    ? process.env["NEXT_PUBLIC_STATUS_URL"].replace(/\/$/, "")
    : "/status";

/** Help / contact support. Set NEXT_PUBLIC_SUPPORT_EMAIL or use mailto. */
export const SUPPORT_EMAIL =
  typeof process.env["NEXT_PUBLIC_SUPPORT_EMAIL"] === "string" &&
  process.env["NEXT_PUBLIC_SUPPORT_EMAIL"].trim() !== ""
    ? process.env["NEXT_PUBLIC_SUPPORT_EMAIL"].trim()
    : null;
