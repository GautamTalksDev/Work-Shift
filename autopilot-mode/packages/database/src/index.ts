/**
 * Typed Supabase client for autopilot-mode.
 * - createSupabaseClient(url, anonKey): for browser/app with RLS (authenticated users).
 * - createSupabaseServiceClient(url, serviceRoleKey): server-only; bypasses RLS (e.g. insert events/activities).
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export type { Database, SupabaseClient };
export type { SessionStatus, ApprovalStatus, ApprovalDecision } from "./types";

// Convenience row types for use in app code
export type SessionRow = Database["public"]["Tables"]["autopilot_sessions"]["Row"];
export type SessionInsert = Database["public"]["Tables"]["autopilot_sessions"]["Insert"];
export type SessionUpdate = Database["public"]["Tables"]["autopilot_sessions"]["Update"];

export type CorporateActivityRow = Database["public"]["Tables"]["corporate_activities"]["Row"];
export type CorporateActivityInsert = Database["public"]["Tables"]["corporate_activities"]["Insert"];
export type CorporateActivityUpdate = Database["public"]["Tables"]["corporate_activities"]["Update"];

export type LaunchedProjectRow = Database["public"]["Tables"]["launched_projects"]["Row"];
export type LaunchedProjectInsert = Database["public"]["Tables"]["launched_projects"]["Insert"];
export type LaunchedProjectUpdate = Database["public"]["Tables"]["launched_projects"]["Update"];

export type EventStreamRow = Database["public"]["Tables"]["events_stream"]["Row"];
export type EventStreamInsert = Database["public"]["Tables"]["events_stream"]["Insert"];
export type EventStreamUpdate = Database["public"]["Tables"]["events_stream"]["Update"];

export type ApprovalQueueRow = Database["public"]["Tables"]["approvals_queue"]["Row"];
export type ApprovalQueueInsert = Database["public"]["Tables"]["approvals_queue"]["Insert"];
export type ApprovalQueueUpdate = Database["public"]["Tables"]["approvals_queue"]["Update"];

export type ApprovalDecisionRow = Database["public"]["Tables"]["approvals_decisions"]["Row"];
export type ApprovalDecisionInsert = Database["public"]["Tables"]["approvals_decisions"]["Insert"];
export type ApprovalDecisionUpdate = Database["public"]["Tables"]["approvals_decisions"]["Update"];

export type MessageTemplateRow = Database["public"]["Tables"]["message_templates"]["Row"];
export type MessageTemplateInsert = Database["public"]["Tables"]["message_templates"]["Insert"];
export type MessageTemplateUpdate = Database["public"]["Tables"]["message_templates"]["Update"];

export type SlackWorkspaceTokenRow = Database["public"]["Tables"]["slack_workspace_tokens"]["Row"];
export type SlackWorkspaceTokenInsert = Database["public"]["Tables"]["slack_workspace_tokens"]["Insert"];
export type SlackWorkspaceTokenUpdate = Database["public"]["Tables"]["slack_workspace_tokens"]["Update"];

export type UsageMetricsRow = Database["public"]["Tables"]["usage_metrics"]["Row"];
export type UsageMetricsInsert = Database["public"]["Tables"]["usage_metrics"]["Insert"];
export type UsageMetricsUpdate = Database["public"]["Tables"]["usage_metrics"]["Update"];

export type SessionMemberRow = Database["public"]["Tables"]["session_members"]["Row"];
export type SessionMemberInsert = Database["public"]["Tables"]["session_members"]["Insert"];
export type SessionMemberUpdate = Database["public"]["Tables"]["session_members"]["Update"];

/**
 * Client for app/auth context. Uses anon key; RLS applies.
 * Use for: dashboard, API when acting as a user.
 */
export function createSupabaseClient(
  url: string,
  anonKey: string
): SupabaseClient<Database> {
  return createClient<Database>(url, anonKey);
}

/**
 * Client with a user's JWT in headers. Use for per-request auth in API.
 * RLS applies as the authenticated user.
 */
export function createSupabaseClientWithAuth(
  url: string,
  anonKey: string,
  accessToken: string
): SupabaseClient<Database> {
  return createClient<Database>(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/**
 * Service-role client. Bypasses RLS. Use only on the server.
 * Use for: inserting events_stream and corporate_activities from backend workers.
 */
export function createSupabaseServiceClient(
  url: string,
  serviceRoleKey: string
): SupabaseClient<Database> {
  return createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
