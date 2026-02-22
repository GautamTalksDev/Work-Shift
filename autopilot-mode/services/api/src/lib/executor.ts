/**
 * Execute approved actions: Slack send_message → chat.postMessage, log, emit.
 */

import type { SupabaseClient } from "@autopilot-mode/database";
import type { Database, CorporateActivityInsert, EventStreamInsert } from "@autopilot-mode/database";

const SLACK_CHAT_POST_MESSAGE = "https://slack.com/api/chat.postMessage";

export interface SlackSendPayload {
  channel: string;
  text: string;
  thread_ts?: string;
  sender?: string;
  original_message?: string;
}

export interface ApprovalRowForExecute {
  id: string;
  session_id: string;
  action_type: string;
  action_payload: unknown;
}

/**
 * Send message to Slack via chat.postMessage.
 * Optional username: display name shown as the sender (Slack may still show an "App" badge).
 */
export async function slackChatPostMessage(
  botToken: string,
  channel: string,
  text: string,
  threadTs?: string,
  username?: string | null
): Promise<{ ok: boolean; ts?: string; error?: string }> {
  const body: Record<string, string> = { channel, text };
  if (threadTs) body["thread_ts"] = threadTs;
  if (username && username.trim()) body["username"] = username.trim();

  const res = await fetch(SLACK_CHAT_POST_MESSAGE, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as { ok?: boolean; ts?: string; error?: string };
  if (!res.ok) {
    return { ok: false, error: data.error ?? res.statusText };
  }
  return { ok: data.ok === true, ts: data.ts, error: data.error };
}

/**
 * When approval is approved and action_type === 'slack.send_message':
 * send via Slack API, log corporate_activities message_sent, emit corporate.message.sent.
 */
export async function executeSlackSendMessage(
  approval: ApprovalRowForExecute,
  botToken: string,
  supabase: SupabaseClient<Database>,
  displayName?: string | null
): Promise<{ ok: true; ts: string } | { ok: false; error: string }> {
  if (approval.action_type !== "slack.send_message") {
    return { ok: false, error: "Not a slack.send_message action" };
  }
  const payload = approval.action_payload as SlackSendPayload | null;
  if (!payload || typeof payload.channel !== "string" || typeof payload.text !== "string") {
    return { ok: false, error: "Invalid action_payload: channel and text required" };
  }

  const result = await slackChatPostMessage(
    botToken,
    payload.channel,
    payload.text,
    typeof payload.thread_ts === "string" ? payload.thread_ts : undefined,
    displayName
  );
  if (!result.ok) {
    return { ok: false, error: result.error ?? "Slack API error" };
  }

  const activityPayload: Record<string, unknown> = {
    channel: payload.channel,
    text: payload.text,
    ts: result.ts ?? null,
    approval_id: approval.id,
  };
  if (payload.thread_ts) activityPayload["thread_ts"] = payload.thread_ts;
  if (payload.sender) activityPayload["sender"] = payload.sender;

  const activityRow: CorporateActivityInsert = {
    session_id: approval.session_id,
    activity_type: "message_sent",
    payload: activityPayload as CorporateActivityInsert["payload"],
  };
  const { error: activityErr } = await supabase
    .from("corporate_activities")
    .insert(activityRow as never);
  if (activityErr) {
    return { ok: false, error: `corporate_activities: ${activityErr.message}` };
  }

  const eventRow: EventStreamInsert = {
    session_id: approval.session_id,
    event_type: "corporate.message.sent",
    payload: {
      approval_id: approval.id,
      channel: payload.channel,
      ts: result.ts ?? undefined,
    } as EventStreamInsert["payload"],
    created_at: new Date().toISOString(),
  };
  const { error: eventErr } = await supabase.from("events_stream").insert(eventRow as never);
  if (eventErr) {
    return { ok: false, error: `events_stream: ${eventErr.message}` };
  }

  return { ok: true, ts: result.ts ?? "" };
}
