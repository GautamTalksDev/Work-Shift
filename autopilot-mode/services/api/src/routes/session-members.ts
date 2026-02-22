/**
 * Session members: invite teammates to a session (viewer or approver role).
 * Uses Supabase auth.admin to resolve email -> user_id for invites.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { Database, SupabaseClient } from "@autopilot-mode/database";

/** Session member row for insert (matches session_members table). */
interface SessionMemberInsert {
  session_id: string;
  user_id: string;
  role?: string;
  invited_by?: string | null;
  created_at?: string;
}
import { authRequireUser } from "../lib/auth.js";
import { getServiceClient } from "../lib/supabase.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function sessionMembersRoutes(app: FastifyInstance): Promise<void> {
  /**
   * GET /v1/sessions/:id/members
   * List members for a session. Caller must own the session or be a member.
   */
  app.get<{ Params: { id: string } }>(
    "/v1/sessions/:id/members",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.params.id;
      if (!UUID_REGEX.test(sessionId)) {
        return reply.code(400).send({ error: "Invalid session ID", code: "VALIDATION_ERROR" });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("session_members")
        .select("id, user_id, role, invited_by, created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false });
      if (error) {
        request.log.error({ err: error }, "Failed to fetch session members");
        return reply.code(500).send({ error: "Failed to fetch members", code: "FETCH_FAILED" });
      }
      return reply.send({ members: data ?? [] });
    }
  );

  /**
   * POST /v1/sessions/:id/members
   * Body: { email: string, role: 'viewer' | 'approver' }
   * Invite by email (resolves to user_id via auth.admin). Caller must own the session.
   */
  app.post<{
    Params: { id: string };
    Body: { email?: string; role?: string };
  }>(
    "/v1/sessions/:id/members",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: { email?: string; role?: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.params.id;
      const email = request.body?.email?.trim();
      const role = request.body?.role === "approver" ? "approver" : "viewer";
      if (!UUID_REGEX.test(sessionId)) {
        return reply.code(400).send({ error: "Invalid session ID", code: "VALIDATION_ERROR" });
      }
      if (!email) {
        return reply.code(400).send({ error: "email is required", code: "VALIDATION_ERROR" });
      }
      const userId = request.auth!.userId!;
      const client = request.supabase! as SupabaseClient<Database>;
      const { data: session, error: sessErr } = await client
        .from("autopilot_sessions")
        .select("id, user_id")
        .eq("id", sessionId)
        .single();
      if (sessErr || !session) {
        return reply.code(404).send({ error: "Session not found", code: "NOT_FOUND" });
      }
      if ((session as { user_id: string }).user_id !== userId) {
        return reply.code(403).send({ error: "Only the session owner can invite", code: "FORBIDDEN" });
      }
      const serviceClient = getServiceClient();
      const { data: userData, error: userErr } = await serviceClient.auth.admin.listUsers();
      const user = userData?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
      if (userErr || !user?.id) {
        return reply.code(400).send({
          error: "No user found with that email. They must sign up first.",
          code: "USER_NOT_FOUND",
        });
      }
      if (user.id === userId) {
        return reply.code(400).send({ error: "You cannot invite yourself", code: "VALIDATION_ERROR" });
      }
      const insert: SessionMemberInsert = {
        session_id: sessionId,
        user_id: user.id,
        role,
        invited_by: userId,
      };
      const { error: insertErr } = await client.from("session_members").insert(insert as never);
      if (insertErr) {
        if ((insertErr as { code?: string }).code === "23505") {
          return reply.code(409).send({ error: "User is already a member", code: "CONFLICT" });
        }
        request.log.error({ err: insertErr }, "Failed to add member");
        return reply.code(500).send({ error: "Failed to add member", code: "INSERT_FAILED" });
      }
      return reply.code(201).send({ ok: true, user_id: user.id, role });
    }
  );

  /**
   * DELETE /v1/sessions/:id/members/:userId
   * Remove a member. Caller must own the session.
   */
  app.delete<{ Params: { id: string; userId: string } }>(
    "/v1/sessions/:id/members/:userId",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string; userId: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.params.id;
      const targetUserId = request.params.userId;
      if (!UUID_REGEX.test(sessionId) || !UUID_REGEX.test(targetUserId)) {
        return reply.code(400).send({ error: "Invalid ID", code: "VALIDATION_ERROR" });
      }
      const userId = request.auth!.userId!;
      const client = request.supabase! as SupabaseClient<Database>;
      const { data: session } = await client
        .from("autopilot_sessions")
        .select("user_id")
        .eq("id", sessionId)
        .single();
      if (!session || (session as { user_id: string }).user_id !== userId) {
        return reply.code(403).send({ error: "Only the session owner can remove members", code: "FORBIDDEN" });
      }
      const { error: delErr } = await client
        .from("session_members")
        .delete()
        .eq("session_id", sessionId)
        .eq("user_id", targetUserId);
      if (delErr) {
        request.log.error({ err: delErr }, "Failed to remove member");
        return reply.code(500).send({ error: "Failed to remove member", code: "DELETE_FAILED" });
      }
      return reply.send({ ok: true });
    }
  );
}
