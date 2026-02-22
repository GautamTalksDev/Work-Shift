/**
 * Usage metrics for plan enforcement. GET current month; increment helpers used by other routes.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { SupabaseClient } from "@autopilot-mode/database";
import { authRequireUser } from "../lib/auth.js";

const MONTH_KEY_FORMAT = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

export function getMonthKey(): string {
  return MONTH_KEY_FORMAT(new Date());
}

export async function incrementUsage(
  client: SupabaseClient,
  userId: string,
  field: "approvals_count" | "founder_generates_count" | "sessions_created_count"
): Promise<void> {
  const monthKey = getMonthKey();
  const { data: row } = await client
    .from("usage_metrics")
    .select("id, approvals_count, founder_generates_count, sessions_created_count")
    .eq("user_id", userId)
    .eq("month_key", monthKey)
    .maybeSingle();
  const r = row as Record<string, unknown> | null;
  const approvals = (r?.["approvals_count"] as number) ?? 0;
  const founder = (r?.["founder_generates_count"] as number) ?? 0;
  const sessions = (r?.["sessions_created_count"] as number) ?? 0;
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    approvals_count: field === "approvals_count" ? approvals + 1 : approvals,
    founder_generates_count: field === "founder_generates_count" ? founder + 1 : founder,
    sessions_created_count: field === "sessions_created_count" ? sessions + 1 : sessions,
  };
  if (r && r["id"]) {
    await client
      .from("usage_metrics")
      .update(updates as never)
      .eq("user_id", userId)
      .eq("month_key", monthKey);
  } else {
    await client.from("usage_metrics").insert({
      user_id: userId,
      month_key: monthKey,
      approvals_count: updates["approvals_count"],
      founder_generates_count: updates["founder_generates_count"],
      sessions_created_count: updates["sessions_created_count"],
    } as never);
  }
}

export async function usageRoutes(app: FastifyInstance): Promise<void> {
  /**
   * GET /v1/usage
   * Returns current month usage for the authenticated user.
   */
  app.get(
    "/v1/usage",
    { preHandler: authRequireUser },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.auth!.userId!;
      const client = request.supabase! as SupabaseClient;
      const monthKey = getMonthKey();
      const { data, error } = await client
        .from("usage_metrics")
        .select("approvals_count, founder_generates_count, sessions_created_count, month_key")
        .eq("user_id", userId)
        .eq("month_key", monthKey)
        .maybeSingle();
      if (error) {
        request.log.error({ err: error }, "Failed to fetch usage");
        return reply.code(500).send({
          error: "Failed to fetch usage",
          code: "USAGE_FETCH_FAILED",
          details: error.message,
        });
      }
      const row = data as Record<string, unknown> | null;
      return reply.send({
        month_key: monthKey,
        approvals_count: (row?.["approvals_count"] as number) ?? 0,
        founder_generates_count: (row?.["founder_generates_count"] as number) ?? 0,
        sessions_created_count: (row?.["sessions_created_count"] as number) ?? 0,
      });
    }
  );
}
