/**
 * Types and constants for the mission-control overview dashboard.
 */

export type TimeRangeKey = "today" | "7d" | "30d";

export const TIME_RANGE_OPTIONS: { value: TimeRangeKey; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

export const OVERVIEW_TIME_RANGE_STORAGE_KEY = "overview-time-range";

/** Start of day in local time (00:00:00). */
export function getRangeStart(range: TimeRangeKey): Date {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (range === "today") {
    return start;
  }
  if (range === "7d") {
    start.setDate(start.getDate() - 6);
    return start;
  }
  // 30d
  start.setDate(start.getDate() - 29);
  return start;
}

export interface OverviewSession {
  id: string;
  name: string | null;
  status: string;
  created_at: string;
  updated_at?: string;
}

/** Event counts by type (and category for charts). */
export interface EventCounts {
  approval_requested: number;
  approval_approved: number;
  approval_rejected: number;
  corporate_drafted: number;
  corporate_sent: number;
  founder_created: number;
  founder_deployed: number;
  session_started: number;
  session_ended: number;
  system_alert: number;
  [key: string]: number;
}

/** Time-bucketed count for activity chart. */
export interface TimeBucket {
  label: string;
  hour?: string;
  date?: string;
  count: number;
  fullDate: Date;
}

/** Category for breakdown chart. */
export interface EventCategoryCount {
  name: string;
  value: number;
  fill: string;
}

/** Channel activity for corporate depth. */
export interface ChannelCount {
  channel: string;
  count: number;
}

/** Approval funnel. */
export interface ApprovalFunnelData {
  requested: number;
  approved: number;
  rejected: number;
  pending: number;
  decidedInRange: number;
  avgDecisionMinutes: number | null;
}

/** Launched project with optional deploy URL. */
export interface LaunchedProjectRow {
  id: string;
  name: string;
  created_at: string;
  payload: Record<string, unknown>;
}

/** Last system alert. */
export interface LastSystemAlert {
  message: string;
  created_at: string;
}

export type DeviceView = "phone" | "tablet" | "laptop";
