/**
 * Session endpoints: start session, get latest.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { Database, SessionInsert, SessionUpdate, SupabaseClient } from "@autopilot-mode/database";
import { authRequireUser } from "../lib/auth.js";
import { incrementUsage } from "./usage.js";

export async function sessionsRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /v1/sessions/start
   * Creates a new autopilot_sessions row for the authenticated user.
   */
  app.post<{
    Body: { name?: string | null };
  }>(
    "/v1/sessions/start",
    { preHandler: authRequireUser },
    async (request: FastifyRequest<{ Body: { name?: string | null } }>, reply: FastifyReply) => {
      const userId = request.auth!.userId!;
      const { name } = request.body ?? {};
      const body = typeof name === "string" || name == null ? { name: name ?? null } : {};
      const insert: SessionInsert = {
          user_id: userId,
          name: body.name ?? null,
          status: "active",
        };
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("autopilot_sessions")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .insert(insert as any)
        .select("id, user_id, name, status, created_at, updated_at")
        .single();
      if (error) {
        request.log.error({ err: error, userId }, "Failed to create session");
        return reply.code(500).send({
          error: "Failed to create session",
          code: "SESSION_CREATE_FAILED",
          details: error.message,
        });
      }
      const session = data as { id: string; user_id: string; name: string | null; status: string; created_at: string; updated_at: string };
      await incrementUsage(client, userId, "sessions_created_count").catch(() => {});
      request.log.info({ sessionId: session.id, userId }, "Session started");
      return reply.code(201).send(session);
    }
  );

  /**
   * GET /v1/sessions/latest
   * Returns the latest session for the authenticated user.
   */
  app.get(
    "/v1/sessions/latest",
    { preHandler: authRequireUser },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.auth!.userId!;
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("autopilot_sessions")
        .select("id, user_id, name, status, created_at, updated_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) {
        request.log.error({ err: error, userId }, "Failed to fetch latest session");
        return reply.code(500).send({
          error: "Failed to fetch session",
          code: "SESSION_FETCH_FAILED",
          details: error.message,
        });
      }
      if (!data) {
        return reply.code(404).send({
          error: "No session found",
          code: "SESSION_NOT_FOUND",
        });
      }
      const session = data as { id: string; user_id: string; name: string | null; status: string; created_at: string; updated_at: string };
      return reply.send(session);
    }
  );

  /**
   * PATCH /v1/sessions/:id
   * Update session status (e.g. pause, end). User must own the session.
   */
  app.patch<{
    Params: { id: string };
    Body: { status?: "active" | "paused" | "ended" };
  }>(
    "/v1/sessions/:id",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: { status?: "active" | "paused" | "ended" } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.params.id;
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(sessionId)) {
        return reply.code(400).send({
          error: "Invalid session ID",
          code: "VALIDATION_ERROR",
        });
      }
      const status = request.body?.status;
      if (!status || !["active", "paused", "ended"].includes(status)) {
        return reply.code(400).send({
          error: "Body must include status: 'active' | 'paused' | 'ended'",
          code: "VALIDATION_ERROR",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data: existing, error: fetchErr } = await client
        .from("autopilot_sessions")
        .select("id, user_id")
        .eq("id", sessionId)
        .single();
      if (fetchErr || !existing) {
        return reply.code(404).send({
          error: "Session not found",
          code: "NOT_FOUND",
        });
      }
      const row = existing as { id: string; user_id: string };
      if (row.user_id !== request.auth!.userId) {
        return reply.code(403).send({
          error: "Not allowed to update this session",
          code: "FORBIDDEN",
        });
      }
      const update: SessionUpdate = { status };
      const { data: updated, error: updateErr } = await client
        .from("autopilot_sessions")
        .update(update as never)
        .eq("id", sessionId)
        .select("id, user_id, name, status, created_at, updated_at")
        .single();
      if (updateErr) {
        request.log.error({ err: updateErr, sessionId }, "Failed to update session");
        return reply.code(500).send({
          error: "Failed to update session",
          code: "SESSION_UPDATE_FAILED",
          details: updateErr.message,
        });
      }
      return reply.send(updated);
    }
  );
}
