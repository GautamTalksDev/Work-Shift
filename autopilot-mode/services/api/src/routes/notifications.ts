/**
 * Notifications: email when new approval is created (e.g. called by worker or webhook).
 * Set RESEND_API_KEY and optionally NOTIFICATION_APPROVAL_FROM_EMAIL.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { getServiceClient } from "../lib/supabase.js";
import { config } from "../config.js";

const FROM_EMAIL = process.env["NOTIFICATION_APPROVAL_FROM_EMAIL"] ?? "Autopilot <notifications@example.com>";

export async function notificationsRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /v1/notifications/notify-new-approval
   * Body: { session_id: string, count?: number }
   * Sends email to session owner if RESEND_API_KEY is set. Use from worker after inserting into approvals_queue.
   */
  app.post<{
    Body: { session_id?: string; count?: number };
    Headers: { authorization?: string };
  }>(
    "/v1/notifications/notify-new-approval",
    async (
      request: FastifyRequest<{ Body: { session_id?: string; count?: number }; Headers: { authorization?: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.body?.session_id;
      const count = request.body?.count ?? 1;
      if (!sessionId || typeof sessionId !== "string") {
        return reply.code(400).send({
          error: "session_id is required",
          code: "VALIDATION_ERROR",
        });
      }
      const resendKey = config.resendApiKey;
      if (!resendKey) {
        return reply.send({ sent: false, reason: "RESEND_API_KEY not set" });
      }
      const client = getServiceClient();
      const { data: session, error: sessionErr } = await client
        .from("autopilot_sessions")
        .select("user_id")
        .eq("id", sessionId)
        .single();
      if (sessionErr || !session) {
        return reply.code(404).send({ error: "Session not found", code: "NOT_FOUND" });
      }
      const userId = (session as { user_id: string }).user_id;
      const { data: user, error: userErr } = await client.auth.admin.getUserById(userId);
      if (userErr || !user?.user?.email) {
        request.log.warn({ userId }, "Could not get user email for notification");
        return reply.send({ sent: false, reason: "no_email" });
      }
      const to = user.user.email;
      const subject = count > 1
        ? `You have ${count} new draft(s) waiting in Autopilot`
        : "You have a new draft waiting in Autopilot";
      const text = `Open the Approvals tab to approve or reject.`;
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: FROM_EMAIL,
            to: [to],
            subject,
            text,
          }),
        });
        if (!res.ok) {
          const errBody = await res.text();
          request.log.warn({ status: res.status, errBody }, "Resend API error");
          return reply.code(502).send({ error: "Failed to send email", code: "SEND_FAILED" });
        }
        return reply.send({ sent: true });
      } catch (e) {
        request.log.warn({ err: e }, "Notification send failed");
        return reply.code(502).send({
          error: e instanceof Error ? e.message : "Send failed",
          code: "SEND_FAILED",
        });
      }
    }
  );
}
