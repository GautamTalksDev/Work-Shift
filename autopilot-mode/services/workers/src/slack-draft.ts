/**
 * Slack draft worker: fetch templates, call AI, create draft, activity, approval, event.
 * Does NOT send to Slack.
 */

import { createSupabaseServiceClient } from "@autopilot-mode/database";
import { draftSlackReply } from "@autopilot-mode/ai";

const SLACK_CASUAL_CATEGORY = "slack_casual";
const TEMPLATES_LIMIT = 10;

export interface SlackDraftBody {
  session_id: string;
  message: string;
  channel: string;
  sender: string;
  thread_ts?: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseSlackDraftBody(body: unknown): SlackDraftBody | null {
  if (body === null || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  const session_id = typeof o["session_id"] === "string" ? o["session_id"] : null;
  const message = typeof o["message"] === "string" ? o["message"] : null;
  const channel = typeof o["channel"] === "string" ? o["channel"] : null;
  const sender = typeof o["sender"] === "string" ? o["sender"] : null;
  if (!session_id || !message || !channel || !sender) return null;
  if (!UUID_REGEX.test(session_id)) return null;
  const thread_ts =
    o["thread_ts"] !== undefined && typeof o["thread_ts"] === "string"
      ? o["thread_ts"]
      : undefined;
  return { session_id, message, channel, sender, thread_ts };
}

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  /** Prefer: OpenRouter or Groq (free) to avoid Gemini quota. */
  OPENROUTER_API_KEY?: string;
  GROQ_API_KEY?: string;
  GOOGLE_GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
}

function getSupabaseEnv(env: Env): { url: string; serviceRoleKey: string } {
  const url = typeof env.SUPABASE_URL === "string" ? env.SUPABASE_URL.trim() : "";
  const key = typeof env.SUPABASE_SERVICE_ROLE_KEY === "string" ? env.SUPABASE_SERVICE_ROLE_KEY.trim().replace(/\r\n?/g, "") : "";
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .dev.vars (no leading/trailing spaces or newlines).");
  }
  return { url, serviceRoleKey: key };
}

export async function handleSlackDraft(
  body: SlackDraftBody,
  env: Env
): Promise<{ ok: true; approval_id: string } | { ok: false; error: string }> {
  const { url, serviceRoleKey } = getSupabaseEnv(env);
  const supabase = createSupabaseServiceClient(url, serviceRoleKey);

  // Fetch top templates by category 'slack_casual'
  const { data: templateRows, error: templatesErr } = await supabase
    .from("message_templates")
    .select("content")
    .eq("category", SLACK_CASUAL_CATEGORY)
    .order("created_at", { ascending: false })
    .limit(TEMPLATES_LIMIT);

  if (templatesErr) {
    const hint =
      templatesErr.message?.toLowerCase().includes("invalid api key") ||
      templatesErr.message?.toLowerCase().includes("jwt")
        ? " Re-copy the service_role key from Supabase Dashboard → Settings → API (one line, no spaces/newlines). Ensure SUPABASE_URL matches that project."
        : "";
    return { ok: false, error: `Supabase: ${templatesErr.message}${hint}` };
  }

  const templates = (templateRows ?? []).map((r: { content: string }) => ({
    content: r.content,
  }));

  let draftText: string;
  let confidenceScore: number;
  const openRouterKey = typeof env.OPENROUTER_API_KEY === "string" ? env.OPENROUTER_API_KEY.trim() : "";
  const groqKey = typeof env.GROQ_API_KEY === "string" ? env.GROQ_API_KEY.trim() : "";
  const useOpenRouterOrGroq = openRouterKey.length > 0 || groqKey.length > 0;
  try {
    const result = await draftSlackReply({
      message: body.message,
      sender: body.sender,
      channel: body.channel,
      templates,
      openRouterApiKey: openRouterKey || undefined,
      groqApiKey: groqKey || undefined,
      googleGeminiApiKey: useOpenRouterOrGroq ? undefined : (typeof env.GOOGLE_GEMINI_API_KEY === "string" ? env.GOOGLE_GEMINI_API_KEY.trim() || undefined : undefined),
      openaiApiKey: typeof env.OPENAI_API_KEY === "string" ? env.OPENAI_API_KEY.trim() || undefined : undefined,
    });
    draftText = result.draft;
    confidenceScore = result.confidence;
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "AI draft failed",
    };
  }

  // 1) Insert corporate_activities: action_type = 'message_draft' with confidence_score
  const { error: activityErr } = await supabase.from("corporate_activities").insert({
    session_id: body.session_id,
    activity_type: "message_draft",
    payload: {
      draft: draftText,
      message: body.message,
      channel: body.channel,
      sender: body.sender,
      thread_ts: body.thread_ts ?? null,
      confidence_score: confidenceScore,
    },
  } as never);
  if (activityErr) {
    const hint =
      activityErr.message?.toLowerCase().includes("invalid api key") ||
      activityErr.message?.toLowerCase().includes("jwt")
        ? " Check that SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .dev.vars are from the SAME Supabase project (Dashboard → Settings → API). Wrong key = Invalid API key."
        : "";
    return { ok: false, error: `corporate_activities: ${activityErr.message}${hint}` };
  }

  // 2) Insert approvals_queue: action_type = 'slack.send_message', status = 'pending'
  const action_payload: Record<string, unknown> = {
    channel: body.channel,
    text: draftText,
    sender: body.sender,
    original_message: body.message,
  };
  if (body.thread_ts !== undefined) action_payload["thread_ts"] = body.thread_ts;

  const { data: approvalRow, error: queueErr } = await supabase
    .from("approvals_queue")
    .insert({
      session_id: body.session_id,
      action_type: "slack.send_message",
      action_payload,
      status: "pending",
    } as never)
    .select("id")
    .single();
  if (queueErr || !approvalRow) {
    return { ok: false, error: `approvals_queue: ${queueErr?.message ?? "no row"}` };
  }
  const approvalId = (approvalRow as { id: string }).id;

  // 3) Emit event corporate.message.drafted with confidence in payload
  const { error: eventErr } = await supabase.from("events_stream").insert({
    session_id: body.session_id,
    event_type: "corporate.message.drafted",
    payload: {
      draft_id: approvalId,
      body_preview: draftText.slice(0, 500),
      confidence_score: confidenceScore,
    },
    created_at: new Date().toISOString(),
  } as never);
  if (eventErr) {
    return { ok: false, error: `events_stream: ${eventErr.message}` };
  }

  return { ok: true, approval_id: approvalId };
}
