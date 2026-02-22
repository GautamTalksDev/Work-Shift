/**
 * Generates random demo data for the mission-control overview.
 * Used when demo mode is enabled so the dashboard can be tested without backend.
 */

import type { EventStreamRow } from "@autopilot-mode/database";
import type { TimeRangeKey } from "./overview-types";
import {
  getRangeStart,
  type OverviewSession,
  type EventCounts,
  type TimeBucket,
  type EventCategoryCount,
  type ChannelCount,
  type ApprovalFunnelData,
  type LaunchedProjectRow,
  type LastSystemAlert,
} from "./overview-types";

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

const PROJECT_NAMES = [
  "Launchpad MVP",
  "API Gateway v2",
  "Mobile App Redesign",
  "Analytics Dashboard",
  "Slack Integration",
];

/** Seeded random for reproducible demo data (same day = same data). */
function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function randomInt(seed: number, min: number, max: number): number {
  return Math.floor(seededRandom(seed) * (max - min + 1)) + min;
}

function uuidV4(seed: number): string {
  const hex = "0123456789abcdef";
  let s = "";
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) s += "-";
    else if (i === 14) s += "4";
    else s += hex[Math.floor(seededRandom(seed + i) * 16)];
  }
  return s;
}

export function generateDemoOverviewData(timeRange: TimeRangeKey): {
  session: OverviewSession;
  events: EventStreamRow[];
  counts: EventCounts;
  timeBuckets: TimeBucket[];
  categoryCounts: EventCategoryCount[];
  channelCounts: ChannelCount[];
  pendingApprovals: number;
  approvalFunnel: ApprovalFunnelData;
  projects: LaunchedProjectRow[];
  lastSystemAlert: LastSystemAlert | null;
  lastEventAt: string | null;
  approvalsList: Array<{ id: string; session_id: string; status: string; created_at: string }>;
  decisions: Array<{ approval_id: string; decided_at: string }>;
  corporateActivities: Array<{ id: string; activity_type: string; payload: unknown; created_at: string }>;
} {
  const daySeed = Math.floor(Date.now() / (24 * 3600 * 1000));
  const rangeStart = getRangeStart(timeRange);
  const now = new Date();
  const sessionId = `demo-${uuidV4(daySeed)}`;
  const sessionCreated = new Date(now);
  sessionCreated.setHours(sessionCreated.getHours() - 4);
  const session: OverviewSession = {
    id: sessionId,
    name: "Demo",
    status: "active",
    created_at: sessionCreated.toISOString(),
    updated_at: now.toISOString(),
  };

  const events: EventStreamRow[] = [];
  let eventSeed = daySeed * 1000;
  const numEvents = 80 + randomInt(eventSeed++, 0, 70);
  for (let i = 0; i < numEvents; i++) {
    const type = EVENT_TYPES[randomInt(eventSeed++, 0, EVENT_TYPES.length - 1)]!;
    const minutesAgo = randomInt(eventSeed++, 0, 7 * 24 * 60);
    const created = new Date(now.getTime() - minutesAgo * 60 * 1000);
    if (created < rangeStart) continue;
    const channel = CHANNELS[randomInt(eventSeed++, 0, CHANNELS.length - 1)] ?? "#general";
    const payload: Record<string, unknown> = {};
    if (type.startsWith("corporate.")) payload["channel"] = channel;
    if (type === "corporate.message.drafted") payload["body_preview"] = "Draft preview…";
    if (type === "system.alert") payload["message"] = "Demo system alert";
    if (type === "founder.project.created") payload["name"] = PROJECT_NAMES[randomInt(eventSeed++, 0, PROJECT_NAMES.length - 1)];
    if (type === "founder.project.deployed") payload["url"] = "https://demo.example.com";

    events.push({
      id: uuidV4(eventSeed++),
      session_id: sessionId,
      event_type: type,
      payload: payload as EventStreamRow["payload"],
      created_at: created.toISOString(),
    } as EventStreamRow);
  }
  events.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const counts: EventCounts = {
    approval_requested: 0,
    approval_approved: 0,
    approval_rejected: 0,
    corporate_drafted: 0,
    corporate_sent: 0,
    founder_created: 0,
    founder_deployed: 0,
    session_started: 0,
    session_ended: 0,
    system_alert: 0,
  };
  const typeToKey: Record<string, keyof EventCounts> = {
    "approval.requested": "approval_requested",
    "approval.approved": "approval_approved",
    "approval.rejected": "approval_rejected",
    "corporate.message.drafted": "corporate_drafted",
    "corporate.message.sent": "corporate_sent",
    "founder.project.created": "founder_created",
    "founder.project.deployed": "founder_deployed",
    "session.started": "session_started",
    "session.ended": "session_ended",
    "system.alert": "system_alert",
  };
  for (const e of events) {
    const key = typeToKey[e.event_type];
    if (key) counts[key] = (counts[key] ?? 0) + 1;
  }

  const isToday = timeRange === "today";
  const bucketMap = new Map<string, { count: number; fullDate: Date }>();
  for (const e of events) {
    const d = new Date(e.created_at);
    const label = isToday
      ? `${d.getHours().toString().padStart(2, "0")}:00`
      : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const key = isToday ? `h-${d.getHours()}` : `d-${d.toDateString()}`;
    const existing = bucketMap.get(key);
    if (existing) existing.count++;
    else
      bucketMap.set(key, {
        count: 1,
        fullDate: isToday
          ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours())
          : new Date(d.getFullYear(), d.getMonth(), d.getDate()),
      });
  }
  const timeBuckets: TimeBucket[] = [...bucketMap.entries()]
    .sort((a, b) => a[1].fullDate.getTime() - b[1].fullDate.getTime())
    .map(([key, { count, fullDate }]) => ({
      label: isToday ? `${fullDate.getHours().toString().padStart(2, "0")}:00` : fullDate.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      hour: isToday ? fullDate.getHours().toString() : undefined,
      date: isToday ? undefined : fullDate.toDateString(),
      count,
      fullDate,
    }));

  const categoryMap = new Map<string, number>();
  for (const e of events) {
    let cat = "System";
    if (e.event_type.startsWith("approval.")) cat = "Approval";
    else if (e.event_type.startsWith("corporate.")) cat = "Corporate";
    else if (e.event_type.startsWith("founder.")) cat = "Founder";
    else if (e.event_type.startsWith("session.")) cat = "Session";
    categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1);
  }
  const categoryColors: Record<string, string> = {
    Corporate: "hsl(187, 85%, 43%)",
    Approval: "hsl(38, 92%, 50%)",
    Founder: "hsl(160, 84%, 39%)",
    Session: "hsl(215, 20%, 65%)",
    System: "hsl(0, 0%, 50%)",
  };
  const categoryCounts: EventCategoryCount[] = [...categoryMap.entries()].map(([name, value]) => ({
    name,
    value,
    fill: categoryColors[name] ?? "hsl(0,0%,50%)",
  }));

  const channelMap = new Map<string, number>();
  for (const e of events) {
    if (e.event_type.startsWith("corporate.")) {
      const ch = (e.payload as Record<string, unknown>)?.["channel"] as string | undefined;
      if (ch) channelMap.set(ch.startsWith("#") ? ch : `#${ch}`, (channelMap.get(ch) ?? 0) + 1);
    }
  }
  const channelCounts: ChannelCount[] = [...channelMap.entries()]
    .map(([channel, count]) => ({ channel, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const numApprovals = 5 + randomInt(daySeed + 1, 0, 10);
  const approvalsList: Array<{ id: string; session_id: string; status: string; created_at: string }> = [];
  const decisions: Array<{ approval_id: string; decided_at: string }> = [];
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  for (let i = 0; i < numApprovals; i++) {
    const status = randomInt(daySeed + 2 + i, 0, 2);
    const statusStr = status === 0 ? "pending" : status === 1 ? "approved" : "rejected";
    if (statusStr === "pending") pending++;
    else if (statusStr === "approved") approved++;
    else rejected++;
    const aid = uuidV4(daySeed + 100 + i);
    const created = new Date(now.getTime() - randomInt(daySeed + 200 + i, 0, 60) * 60 * 1000);
    approvalsList.push({
      id: aid,
      session_id: sessionId,
      status: statusStr,
      created_at: created.toISOString(),
    });
    if (statusStr !== "pending") {
      const decided = new Date(created.getTime() + randomInt(daySeed + 300 + i, 2, 30) * 60 * 1000);
      decisions.push({ approval_id: aid, decided_at: decided.toISOString() });
    }
  }
  const approvalFunnel: ApprovalFunnelData = {
    requested: numApprovals,
    approved,
    rejected,
    pending,
    decidedInRange: approved + rejected,
    avgDecisionMinutes: approved + rejected > 0 ? 5 + randomInt(daySeed + 400, 0, 15) : null,
  };

  const numProjects = 2 + randomInt(daySeed + 500, 0, 3);
  const projects: LaunchedProjectRow[] = [];
  for (let i = 0; i < numProjects; i++) {
    projects.push({
      id: uuidV4(daySeed + 600 + i),
      name: PROJECT_NAMES[i % PROJECT_NAMES.length] ?? "Project",
      created_at: new Date(now.getTime() - (i + 1) * 3600 * 1000).toISOString(),
      payload: { url: `https://demo-${i}.example.com` },
    });
  }

  const lastAlert = events.find((e) => e.event_type === "system.alert");
  const lastSystemAlert: LastSystemAlert | null = lastAlert
    ? {
        message: String((lastAlert.payload as Record<string, unknown>)?.["message"] ?? "System alert"),
        created_at: lastAlert.created_at,
      }
    : null;

  const corporateActivities = events
    .filter((e) => e.event_type.startsWith("corporate."))
    .slice(0, 30)
    .map((e) => ({
      id: (e as EventStreamRow).id,
      activity_type: e.event_type === "corporate.message.sent" ? "message_sent" : "message_draft",
      payload: e.payload,
      created_at: e.created_at,
    }));

  return {
    session,
    events,
    counts,
    timeBuckets,
    categoryCounts,
    channelCounts,
    pendingApprovals: pending,
    approvalFunnel,
    projects,
    lastSystemAlert,
    lastEventAt: events.length > 0 ? events[0]!.created_at : null,
    approvalsList,
    decisions,
    corporateActivities,
  };
}
