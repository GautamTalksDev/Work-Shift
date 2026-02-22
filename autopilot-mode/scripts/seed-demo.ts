/**
 * Seed demo data so the dashboard looks alive.
 *
 * Usage:
 *   SESSION_ID=uuid     Use existing session (insert events/approvals into it).
 *   USER_ID=uuid        Create a new "Demo" session for this user and seed it (no SESSION_ID needed).
 *
 * Requires: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and either SESSION_ID or USER_ID.
 * Loads .env from services/api/.env if present.
 */

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createSupabaseServiceClient } from "@autopilot-mode/database";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiEnv = path.join(__dirname, "..", "services", "api", ".env");
dotenv.config({ path: apiEnv });
dotenv.config(); // cwd .env

const SUPABASE_URL = process.env["SUPABASE_URL"] ?? process.env["NEXT_PUBLIC_SUPABASE_URL"];
const SUPABASE_SERVICE_ROLE_KEY =
  process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
const SESSION_ID = process.env["SESSION_ID"];
const USER_ID = process.env["USER_ID"];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set in env or services/api/.env");
  process.exit(1);
}

let sessionId: string;

if (SESSION_ID && UUID_REGEX.test(SESSION_ID)) {
  sessionId = SESSION_ID;
  console.log("Using existing SESSION_ID:", sessionId);
} else if (USER_ID && UUID_REGEX.test(USER_ID)) {
  const supabaseCreate = createSupabaseServiceClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const { data: session, error } = await supabaseCreate
    .from("autopilot_sessions")
    .insert({
      user_id: USER_ID,
      name: "Demo",
      status: "active",
    } as never)
    .select("id")
    .single();
  if (error || !session) {
    console.error("Failed to create Demo session:", error?.message ?? "unknown");
    process.exit(1);
  }
  sessionId = (session as { id: string }).id;
  console.log("Created Demo session for USER_ID:", sessionId);
} else {
  console.error("Provide either SESSION_ID (existing session UUID) or USER_ID (your auth user UUID).");
  console.error("Example: USER_ID=your-user-uuid pnpm exec tsx scripts/seed-demo.ts");
  console.error("Example: SESSION_ID=existing-session-uuid pnpm exec tsx scripts/seed-demo.ts");
  process.exit(1);
}

const supabase = createSupabaseServiceClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function randomInt(seed: number, min: number, max: number): number {
  return Math.floor(seededRandom(seed) * (max - min + 1)) + min;
}

const EVENT_TYPES = [
  "session.started",
  "session.ended",
  "corporate.message.drafted",
  "corporate.message.sent",
  "approval.requested",
  "approval.approved",
  "approval.rejected",
  "founder.project.created",
  "founder.project.deployed",
  "system.alert",
] as const;

const CHANNELS = ["#general", "#eng", "#design", "#product", "#random", "#support"];
const PROJECT_NAMES = ["Launchpad MVP", "API Gateway v2", "Mobile App Redesign", "Analytics Dashboard"];

const daySeed = Math.floor(Date.now() / (24 * 3600 * 1000));
const now = new Date();

// 1) Events (80–120) over last 7 days
const numEvents = 80 + randomInt(daySeed, 0, 40);
const eventRows: Array<{ session_id: string; event_type: string; payload: Record<string, unknown>; created_at: string }> = [];
for (let i = 0; i < numEvents; i++) {
  const type = EVENT_TYPES[randomInt(daySeed + i, 0, EVENT_TYPES.length - 1)];
  const minutesAgo = randomInt(daySeed + 100 + i, 0, 7 * 24 * 60);
  const created = new Date(now.getTime() - minutesAgo * 60 * 1000);
  const payload: Record<string, unknown> = {};
  if (type.startsWith("corporate.")) payload["channel"] = CHANNELS[randomInt(daySeed + 200 + i, 0, CHANNELS.length - 1)];
  if (type === "corporate.message.drafted") payload["body_preview"] = "Draft preview for demo";
  if (type === "system.alert") payload["message"] = "Demo system alert";
  if (type === "founder.project.created") payload["name"] = PROJECT_NAMES[randomInt(daySeed + 300 + i, 0, PROJECT_NAMES.length - 1)];
  if (type === "founder.project.deployed") payload["url"] = "https://demo.example.com";
  eventRows.push({
    session_id: sessionId,
    event_type: type,
    payload,
    created_at: created.toISOString(),
  });
}

const { error: eventsErr } = await supabase.from("events_stream").insert(eventRows as never);
if (eventsErr) {
  console.error("events_stream insert failed:", eventsErr.message);
  process.exit(1);
}
console.log("Inserted", eventRows.length, "events");

// 2) Corporate activities (15–25)
const numCorp = 15 + randomInt(daySeed + 400, 0, 10);
const corpRows: Array<{ session_id: string; activity_type: string; payload: Record<string, unknown>; created_at: string }> = [];
for (let i = 0; i < numCorp; i++) {
  const type = randomInt(daySeed + 500 + i, 0, 1) === 0 ? "message_draft" : "message_sent";
  const created = new Date(now.getTime() - randomInt(daySeed + 600 + i, 0, 48) * 60 * 60 * 1000);
  corpRows.push({
    session_id: sessionId,
    activity_type: type,
    payload: { channel: CHANNELS[i % CHANNELS.length] },
    created_at: created.toISOString(),
  });
}
const { error: corpErr } = await supabase.from("corporate_activities").insert(corpRows as never);
if (corpErr) {
  console.error("corporate_activities insert failed:", corpErr.message);
  process.exit(1);
}
console.log("Inserted", corpRows.length, "corporate activities");

// 3) Launched projects (2–4)
const numProj = 2 + randomInt(daySeed + 700, 0, 2);
const projRows: Array<{ session_id: string; name: string; payload: Record<string, unknown>; created_at: string }> = [];
for (let i = 0; i < numProj; i++) {
  projRows.push({
    session_id: sessionId,
    name: PROJECT_NAMES[i % PROJECT_NAMES.length],
    payload: { url: `https://demo-${i}.example.com` },
    created_at: new Date(now.getTime() - (i + 1) * 3600 * 1000).toISOString(),
  });
}
const { error: projErr } = await supabase.from("launched_projects").insert(projRows as never);
if (projErr) {
  console.error("launched_projects insert failed:", projErr.message);
  process.exit(1);
}
console.log("Inserted", projRows.length, "launched projects");

// 4) Approvals queue (mix of pending / approved / rejected)
const numApprovals = 8 + randomInt(daySeed + 800, 0, 7);
const approvalRows: Array<{
  session_id: string;
  action_type: string;
  action_payload: Record<string, unknown>;
  status: string;
  created_at: string;
}> = [];
for (let i = 0; i < numApprovals; i++) {
  const statusRoll = randomInt(daySeed + 900 + i, 0, 2);
  const status = statusRoll === 0 ? "pending" : statusRoll === 1 ? "approved" : "rejected";
  const created = new Date(now.getTime() - randomInt(daySeed + 1000 + i, 0, 72) * 60 * 60 * 1000);
  approvalRows.push({
    session_id: sessionId,
    action_type: "slack.send_message",
    action_payload: {
      channel: CHANNELS[i % CHANNELS.length],
      text: "Demo reply " + (i + 1),
      sender: "Demo User",
      original_message: "Original message for demo",
    },
    status,
    created_at: created.toISOString(),
  });
}

const { data: insertedApprovals, error: approvalsErr } = await supabase
  .from("approvals_queue")
  .insert(approvalRows as never)
  .select("id, status, created_at");

if (approvalsErr) {
  console.error("approvals_queue insert failed:", approvalsErr.message);
  process.exit(1);
}
console.log("Inserted", approvalRows.length, "approvals");

// 5) Approvals decisions for approved/rejected
const inserted = (insertedApprovals ?? []) as Array<{ id: string; status: string; created_at: string }>;
const decisionRows: Array<{ approval_id: string; decision: string; decided_at: string }> = [];
for (const row of inserted) {
  if (row.status === "pending") continue;
  const created = new Date(row.created_at);
  const decided = new Date(created.getTime() + (5 + randomInt(daySeed + 1100, 0, 25)) * 60 * 1000);
  decisionRows.push({
    approval_id: row.id,
    decision: row.status as "approved" | "rejected",
    decided_at: decided.toISOString(),
  });
}
if (decisionRows.length > 0) {
  const { error: decErr } = await supabase.from("approvals_decisions").insert(decisionRows as never);
  if (decErr) {
    console.error("approvals_decisions insert failed:", decErr.message);
    process.exit(1);
  }
  console.log("Inserted", decisionRows.length, "decisions");
}

console.log("\nDone. Session ID:", sessionId);
console.log("Refresh the dashboard (Overview, Live, Approvals, Corporate, Founder) to see the demo data.");
