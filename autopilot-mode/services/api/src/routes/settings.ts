/**
 * Settings: Slack workspace tokens (test workspace only).
 * Tokens stored encrypted; ENCRYPTION_KEY required for save/use.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type {
  Database,
  SlackWorkspaceTokenRow,
  SlackWorkspaceTokenInsert,
  SupabaseClient,
} from "@autopilot-mode/database";
import { authRequireUser } from "../lib/auth.js";
import { encrypt, decrypt } from "../lib/encryption.js";
import { config } from "../config.js";

const WORKSPACE_TEST = "test";

export async function settingsRoutes(app: FastifyInstance): Promise<void> {
  /**
   * GET /v1/settings/slack
   * Returns whether Slack is configured for the test workspace (no token value).
   */
  app.get(
    "/v1/settings/slack",
    { preHandler: authRequireUser },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const client = request.supabase! as SupabaseClient<Database>;
      const userId = request.auth!.userId!;

      const { data, error } = await client
        .from("slack_workspace_tokens")
        .select("workspace_id, display_name")
        .eq("user_id", userId)
        .eq("workspace_id", WORKSPACE_TEST)
        .maybeSingle();
      if (error) {
        request.log.error({ err: error }, "Failed to fetch Slack settings");
        return reply.code(500).send({
          error: "Failed to fetch settings",
          code: "SETTINGS_FETCH_FAILED",
          details: error.message,
        });
      }
      const configured = !!data;
      const row = data as { workspace_id: string; display_name?: string | null } | null;
      return reply.send({
        configured,
        workspace_id: configured ? WORKSPACE_TEST : undefined,
        display_name: row?.display_name ?? undefined,
      });
    }
  );

  /**
   * POST /v1/settings/slack
   * Body: { workspace_id?: 'test', bot_token?: string, display_name?: string }
   * Encrypts and upserts token. Optional display_name: name shown when the bot posts to Slack.
   */
  app.post<{
    Body: { workspace_id?: string; bot_token?: string; display_name?: string | null };
  }>(
    "/v1/settings/slack",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Body: { workspace_id?: string; bot_token?: string; display_name?: string | null } }>,
      reply: FastifyReply
    ) => {
      const userId = request.auth!.userId!;
      const workspaceId = request.body?.workspace_id ?? WORKSPACE_TEST;
      const botToken = request.body?.bot_token;
      const displayName = request.body?.display_name;

      if (workspaceId !== WORKSPACE_TEST) {
        return reply.code(400).send({
          error: "Only test workspace is supported",
          code: "VALIDATION_ERROR",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;

      const { data: existingRow } = await client
        .from("slack_workspace_tokens")
        .select("id, display_name")
        .eq("user_id", userId)
        .eq("workspace_id", WORKSPACE_TEST)
        .maybeSingle();

      const resolvedDisplayName =
        displayName !== undefined
          ? (displayName === "" ? null : displayName)
          : (existingRow as { display_name?: string | null } | null)?.display_name ?? null;

      if (typeof botToken === "string" && botToken.trim()) {
        const encryptionKey = config.encryptionKey;
        if (!encryptionKey) {
          return reply.code(503).send({
            error: "Slack token encryption not configured (ENCRYPTION_KEY)",
            code: "CONFIG_MISSING",
          });
        }
        let encrypted: string;
        try {
          encrypted = encrypt(botToken.trim(), encryptionKey);
        } catch (e) {
          request.log.warn({ err: e }, "Encryption failed");
          return reply.code(400).send({
            error: "Invalid ENCRYPTION_KEY (must be 64 hex characters)",
            code: "CONFIG_ERROR",
          });
        }
        const now = new Date().toISOString();
        const payload = {
          user_id: userId,
          workspace_id: WORKSPACE_TEST,
          encrypted_bot_token: encrypted,
          updated_at: now,
          display_name: resolvedDisplayName,
        } as SlackWorkspaceTokenInsert;
        const { error: upsertErr } = await client
          .from("slack_workspace_tokens")
          .upsert(payload as never, { onConflict: "user_id,workspace_id" });
        if (upsertErr) {
          request.log.error({ err: upsertErr }, "Failed to save Slack token");
          const errMsg = upsertErr instanceof Error ? upsertErr.message : String(upsertErr);
          return reply.code(500).send({
            error: "Failed to save token",
            code: "SETTINGS_SAVE_FAILED",
            details: errMsg,
          });
        }
      } else if (displayName !== undefined && existingRow) {
        const { error: updateErr } = await client
          .from("slack_workspace_tokens")
          .update({
            display_name: resolvedDisplayName,
            updated_at: new Date().toISOString(),
          } as never)
          .eq("user_id", userId)
          .eq("workspace_id", WORKSPACE_TEST);
        if (updateErr) {
          request.log.error({ err: updateErr }, "Failed to update display_name");
          return reply.code(500).send({
            error: "Failed to update display name",
            code: "SETTINGS_SAVE_FAILED",
          });
        }
      } else if (typeof botToken !== "string" || !botToken?.trim()) {
        return reply.code(400).send({
          error: "bot_token is required when adding Slack",
          code: "VALIDATION_ERROR",
        });
      }

      return reply.code(200).send({ ok: true, workspace_id: WORKSPACE_TEST });
    }
  );
}

/**
 * Get decrypted Slack bot token and optional display name for a user (test workspace).
 * Returns null if not configured or ENCRYPTION_KEY missing.
 */
export async function getSlackBotTokenForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
  workspaceId?: string
): Promise<{ token: string; displayName: string | null } | null> {
  if (!config.encryptionKey) return null;
  let query = supabase
    .from("slack_workspace_tokens")
    .select("encrypted_bot_token, display_name")
    .eq("user_id", userId);
  if (workspaceId) {
    query = query.eq("workspace_id", workspaceId);
  } else {
    query = query.order("updated_at", { ascending: false }).limit(1);
  }
  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;
  const row = data as SlackWorkspaceTokenRow & { display_name?: string | null };
  try {
    const token = decrypt(row.encrypted_bot_token, config.encryptionKey!);
    const displayName =
      typeof row.display_name === "string" && row.display_name.trim()
        ? row.display_name.trim()
        : null;
    return { token, displayName };
  } catch {
    return null;
  }
}
