/**
 * Approvals workflow: list, approve, reject.
 * On approve: update status, insert decision, emit event; if action_type is slack.send_message, execute (send to Slack, log, emit corporate.message.sent).
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type {
  Database,
  ApprovalQueueRow,
  ApprovalQueueUpdate,
  ApprovalDecisionInsert,
  EventStreamInsert,
  SupabaseClient,
} from "@autopilot-mode/database";
import { authRequireUser } from "../lib/auth.js";
import { executeSlackSendMessage } from "../lib/executor.js";
import { getSlackBotTokenForUser } from "./settings.js";
import { getIdempotentResponse, setIdempotentResponse } from "../lib/idempotency.js";
import { incrementUsage } from "./usage.js";

type ApproveRejectBody = { reason?: string } | undefined;

async function emitApprovalEvent(
  supabase: SupabaseClient<Database>,
  sessionId: string,
  decision: "approved" | "rejected",
  approvalId: string,
  reason?: string | null,
  decidedBy?: string | null
): Promise<void> {
  const eventType = decision === "approved" ? "approval.approved" : "approval.rejected";
  const payload: Record<string, unknown> = {
    approval_id: approvalId,
    decided_by: decidedBy ?? undefined,
  };
  if (reason) payload["reason"] = reason;
  const row: EventStreamInsert = {
    session_id: sessionId,
    event_type: eventType,
    payload: payload as EventStreamInsert["payload"],
    created_at: new Date().toISOString(),
  };
  await supabase.from("events_stream").insert(row as never);
}

export async function approvalsRoutes(app: FastifyInstance): Promise<void> {
  /**
   * GET /v1/approvals?session_id=<uuid>
   * Returns approvals for the session. User must own the session (RLS).
   */
  app.get<{
    Querystring: { session_id?: string };
  }>(
    "/v1/approvals",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Querystring: { session_id?: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.query.session_id;
      if (!sessionId || typeof sessionId !== "string") {
        return reply.code(400).send({
          error: "Missing or invalid session_id query parameter",
          code: "VALIDATION_ERROR",
        });
      }
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(sessionId)) {
        return reply.code(400).send({
          error: "session_id must be a valid UUID",
          code: "VALIDATION_ERROR",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("approvals_queue")
        .select("id, session_id, action_type, action_payload, status, created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false });
      if (error) {
        request.log.error({ err: error, sessionId }, "Failed to fetch approvals");
        return reply.code(500).send({
          error: "Failed to fetch approvals",
          code: "APPROVALS_FETCH_FAILED",
          details: error.message,
        });
      }
      return reply.send({ approvals: (data ?? []) as ApprovalQueueRow[] });
    }
  );

  /**
   * POST /v1/approvals/:id/approve
   * Body: { reason?: string }
   * Marks status approved, inserts decision, emits approval.approved event.
   */
  app.post<{
    Params: { id: string };
    Body: ApproveRejectBody;
    Headers: { "idempotency-key"?: string };
  }>(
    "/v1/approvals/:id/approve",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: ApproveRejectBody; Headers: { "idempotency-key"?: string } }>,
      reply: FastifyReply
    ) => {
      const idempotencyKey = request.headers["idempotency-key"];
      if (idempotencyKey && typeof idempotencyKey === "string") {
        const cached = getIdempotentResponse(idempotencyKey);
        if (cached) return reply.code(cached.statusCode).send(cached.body);
      }

      const approvalId = request.params.id;
      const userId = request.auth!.userId!;
      const reason = request.body?.reason ?? null;
      const client = request.supabase! as SupabaseClient<Database>;

      const { data: approval, error: fetchErr } = await client
        .from("approvals_queue")
        .select("id, session_id, status, action_type, action_payload")
        .eq("id", approvalId)
        .single();
      if (fetchErr || !approval) {
        return reply.code(404).send({
          error: "Approval not found",
          code: "NOT_FOUND",
        });
      }
      const row = approval as {
        id: string;
        session_id: string;
        status: string;
        action_type: string;
        action_payload: unknown;
      };
      if (row.status !== "pending") {
        const conflictBody = { error: "Approval already decided", code: "CONFLICT" };
        if (idempotencyKey && typeof idempotencyKey === "string") {
          setIdempotentResponse(idempotencyKey, 409, conflictBody);
        }
        return reply.code(409).send(conflictBody);
      }

      const updateApproved: ApprovalQueueUpdate = { status: "approved" };
      const { error: updateErr } = await client
        .from("approvals_queue")
        .update(updateApproved as never)
        .eq("id", approvalId);
      if (updateErr) {
        request.log.error({ err: updateErr, approvalId }, "Failed to update approval");
        return reply.code(500).send({
          error: "Failed to update approval",
          code: "APPROVAL_UPDATE_FAILED",
          details: updateErr.message,
        });
      }

      const decisionApproved: ApprovalDecisionInsert = {
        approval_id: approvalId,
        decision: "approved",
        decided_by: userId,
        reason,
      };
      const { error: insertDecErr } = await client
        .from("approvals_decisions")
        .insert(decisionApproved as never);
      if (insertDecErr) {
        request.log.error({ err: insertDecErr }, "Failed to insert decision");
        // best-effort: already updated status
      }

      await emitApprovalEvent(client, row.session_id, "approved", approvalId, reason, userId);
      await incrementUsage(client, userId, "approvals_count").catch(() => {});

      // Execute approved action when type is slack.send_message (session owner = approver for RLS)
      let executionError: string | undefined;
      if (row.action_type === "slack.send_message") {
        const slack = await getSlackBotTokenForUser(client, userId);
        if (slack) {
          const result = await executeSlackSendMessage(
            {
              id: row.id,
              session_id: row.session_id,
              action_type: row.action_type,
              action_payload: row.action_payload,
            },
            slack.token,
            client,
            slack.displayName
          );
          if (!result.ok) {
            executionError = result.error;
            request.log.warn({ approvalId, error: result.error }, "Slack execution failed");
          }
        } else {
          executionError = "Slack not configured for test workspace";
          request.log.warn({ approvalId }, "Slack token missing for user");
        }
      }

      request.log.info({ approvalId, userId }, "Approval approved");
      const responseBody = {
        ok: true,
        status: "approved",
        ...(executionError && { execution_error: executionError }),
      };
      if (idempotencyKey && typeof idempotencyKey === "string") {
        setIdempotentResponse(idempotencyKey, 200, responseBody);
      }
      return reply.code(200).send(responseBody);
    }
  );

  /**
   * POST /v1/approvals/:id/reject
   * Body: { reason?: string }
   * Idempotency-Key header supported (same as approve).
   */
  app.post<{
    Params: { id: string };
    Body: ApproveRejectBody;
    Headers: { "idempotency-key"?: string };
  }>(
    "/v1/approvals/:id/reject",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: ApproveRejectBody; Headers: { "idempotency-key"?: string } }>,
      reply: FastifyReply
    ) => {
      const idempotencyKey = request.headers["idempotency-key"];
      if (idempotencyKey && typeof idempotencyKey === "string") {
        const cached = getIdempotentResponse(idempotencyKey);
        if (cached) return reply.code(cached.statusCode).send(cached.body);
      }

      const approvalId = request.params.id;
      const userId = request.auth!.userId!;
      const reason = request.body?.reason ?? null;
      const client = request.supabase! as SupabaseClient<Database>;

      const { data: approval, error: fetchErr } = await client
        .from("approvals_queue")
        .select("id, session_id, status")
        .eq("id", approvalId)
        .single();
      if (fetchErr || !approval) {
        return reply.code(404).send({
          error: "Approval not found",
          code: "NOT_FOUND",
        });
      }
      const row = approval as { id: string; session_id: string; status: string };
      if (row.status !== "pending") {
        const conflictBody = { error: "Approval already decided", code: "CONFLICT" };
        if (idempotencyKey && typeof idempotencyKey === "string") {
          setIdempotentResponse(idempotencyKey, 409, conflictBody);
        }
        return reply.code(409).send(conflictBody);
      }

      const updateRejected: ApprovalQueueUpdate = { status: "rejected" };
      const { error: updateErr } = await client
        .from("approvals_queue")
        .update(updateRejected as never)
        .eq("id", approvalId);
      if (updateErr) {
        request.log.error({ err: updateErr, approvalId }, "Failed to update approval");
        return reply.code(500).send({
          error: "Failed to update approval",
          code: "APPROVAL_UPDATE_FAILED",
          details: updateErr.message,
        });
      }

      const decisionRejected: ApprovalDecisionInsert = {
        approval_id: approvalId,
        decision: "rejected",
        decided_by: userId,
        reason,
      };
      const { error: insertDecErr } = await client
        .from("approvals_decisions")
        .insert(decisionRejected as never);
      if (insertDecErr) {
        request.log.error({ err: insertDecErr }, "Failed to insert decision");
      }

      await emitApprovalEvent(client, row.session_id, "rejected", approvalId, reason, userId);

      request.log.info({ approvalId, userId }, "Approval rejected");
      const rejectBody = { ok: true, status: "rejected" };
      if (idempotencyKey && typeof idempotencyKey === "string") {
        setIdempotentResponse(idempotencyKey, 200, rejectBody);
      }
      return reply.code(200).send(rejectBody);
    }
  );
}
