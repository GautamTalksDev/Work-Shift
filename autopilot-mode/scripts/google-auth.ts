/**
 * One-time Google OAuth setup for Calendar API.
 * Reads GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET from env,
 * prints consent URL, then exchanges the pasted code for tokens and prints refresh_token.
 *
 * Run: pnpm google-auth
 * Loads .env from repo root and services/api/.env so keys in either place are used.
 * In Google Cloud Console, add redirect URI: http://localhost
 */

import { createInterface } from "node:readline";
import { join } from "node:path";
import { config } from "dotenv";
import { google } from "googleapis";

// Load env from root and services/api (script runs from repo root)
const cwd = process.cwd();
config({ path: join(cwd, ".env") });
config({ path: join(cwd, "services", "api", ".env") });

const REDIRECT_URI = "http://localhost";
const SCOPES = ["https://www.googleapis.com/auth/calendar.readonly"];

function getEnv(name: string): string {
  const v = process.env[name];
  if (!v?.trim()) {
    console.error(`Missing env: ${name}`);
    process.exit(1);
  }
  return v.trim();
}

function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function extractCode(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/[?&]code=([^&\s]+)/);
  if (match) return decodeURIComponent(match[1]);
  return trimmed;
}

async function main(): Promise<void> {
  const clientId = getEnv("GOOGLE_CALENDAR_CLIENT_ID");
  const clientSecret = getEnv("GOOGLE_CALENDAR_CLIENT_SECRET");

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });

  console.log("\n1. Open this URL in your browser and sign in / authorize:\n");
  console.log(url);
  console.log("\n2. You will be redirected to localhost (page may not load).");
  console.log("   Copy the FULL URL from the address bar, or copy only the 'code' param.\n");

  const raw = await prompt("3. Paste the full redirect URL or the code here: ");
  const code = extractCode(raw);
  if (!code) {
    console.error("No authorization code found in input.");
    process.exit(1);
  }

  const { tokens } = await oauth2Client.getToken(code);
  if (!tokens.refresh_token) {
    console.error("No refresh_token in response. Re-run and ensure you use prompt: 'consent' and complete consent.");
    process.exit(1);
  }

  console.log("\n--- Success. Add this to your .env ---\n");
  console.log("GOOGLE_CALENDAR_REFRESH_TOKEN=" + tokens.refresh_token);
  console.log("\n--- (access_token expires; use refresh_token to get new ones) ---\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
