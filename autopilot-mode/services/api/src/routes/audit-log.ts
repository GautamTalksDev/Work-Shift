/**
 * Audit log: list approval decisions (who approved/rejected what, when).
 * Reads from approvals_decisions joined with approvals_queue; no PII in payload.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { SupabaseClient } from "@autopilot-mode/database";
import { authRequireUser } from "../lib/auth.js";

export type AuditLogEntry = {
  id: string;
  approval_id: string;
  decision: "approved" | "rejected";
  decided_by: string | null;
  decided_at: string;
  reason: string | null;
  action_type: string;
  session_id: string;
  approval_created_at: string;
};

export async function auditLogRoutes(app: FastifyInstance): Promise<void> {
  /**
   * GET /v1/audit-log?session_id=<uuid>&from=&to=&action_type=&limit=
   * Returns audit entries for the session (decisions with approval context). User must own session (RLS).
   */
  app.get<{
    Querystring: {
      session_id?: string;
      from?: string;
      to?: string;
      action_type?: string;
      limit?: string;
    };
  }>(
    "/v1/audit-log",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{
        Querystring: {
          session_id?: string;
          from?: string;
          to?: string;
          action_type?: string;
          limit?: string;
        };
      }>,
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
      const limit = Math.min(
        Math.max(1, parseInt(request.query.limit ?? "50", 10) || 50),
        200
      );
      const client = request.supabase! as SupabaseClient;
      const from = request.query.from;
      const to = request.query.to;
      const actionType = request.query.action_type;

      // Get approval IDs for this session (RLS: user must own session)
      let approvalsQuery = client
        .from("approvals_queue")
        .select("id, action_type, created_at")
        .eq("session_id", sessionId);
      if (actionType && typeof actionType === "string") {
        approvalsQuery = approvalsQuery.eq("action_type", actionType);
      }
      const { data: approvals, error: approvalsErr } = await approvalsQuery;
      if (approvalsErr) {
        request.log.error({ err: approvalsErr, sessionId }, "Failed to fetch approvals for audit");
        return reply.code(500).send({
          error: "Failed to fetch audit log",
          code: "AUDIT_LOG_FETCH_FAILED",
          details: approvalsErr.message,
        });
      }
      const approvalIds = (approvals ?? []).map((a: Record<string, unknown>) => a["id"] as string);
      const approvalMap = new Map(
        (approvals ?? []).map((a: Record<string, unknown>) => [
          a["id"] as string,
          { action_type: a["action_type"] as string, created_at: a["created_at"] as string },
        ])
      );
      if (approvalIds.length === 0) {
        return reply.send({ entries: [] });
      }

      // Get decisions for those approvals
      let decisionsQuery = client
        .from("approvals_decisions")
        .select("id, approval_id, decision, decided_by, decided_at, reason")
        .in("approval_id", approvalIds)
        .order("decided_at", { ascending: false })
        .limit(limit);
      if (from && typeof from === "string") {
        decisionsQuery = decisionsQuery.gte("decided_at", from);
      }
      if (to && typeof to === "string") {
        decisionsQuery = decisionsQuery.lte("decided_at", to);
      }
      const { data: decisions, error: decisionsErr } = await decisionsQuery;
      if (decisionsErr) {
        request.log.error({ err: decisionsErr, sessionId }, "Failed to fetch decisions");
        return reply.code(500).send({
          error: "Failed to fetch audit log",
          code: "AUDIT_LOG_FETCH_FAILED",
          details: decisionsErr.message,
        });
      }

      const entries: AuditLogEntry[] = (decisions ?? []).map((d: Record<string, unknown>) => {
        const info = approvalMap.get(d["approval_id"] as string) ?? {
          action_type: "",
          created_at: "",
        };
        return {
          id: d["id"] as string,
          approval_id: d["approval_id"] as string,
          decision: d["decision"] as "approved" | "rejected",
          decided_by: d["decided_by"] as string | null,
          decided_at: d["decided_at"] as string,
          reason: d["reason"] as string | null,
          action_type: info.action_type,
          session_id: sessionId,
          approval_created_at: info.created_at,
        };
      });

      return reply.send({ entries });
    }
  );
}
