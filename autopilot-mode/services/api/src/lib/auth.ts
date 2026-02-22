/**
 * Auth preHandlers: require user JWT or allow service role.
 */

import type { FastifyRequest, FastifyReply } from "fastify";
import { getClientForRequest } from "./supabase.js";

export interface AuthContext {
  userId: string | null;
  isServiceRole: boolean;
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthContext;
    supabase?: import("@autopilot-mode/database").SupabaseClient<
      import("@autopilot-mode/database").Database
    >;
  }
}

/**
 * Resolves Supabase client and optional user from Authorization header.
 * Attaches request.supabase and request.auth. Use for routes that accept either user or service role.
 */
export async function authOptional(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader) {
    return reply.code(401).send({
      error: "Missing Authorization header",
      code: "UNAUTHORIZED",
    });
  }
  try {
    const { client, userId } = await getClientForRequest(authHeader);
    request.supabase = client;
    request.auth = {
      userId,
      isServiceRole: userId === null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid token";
    request.log.warn({ err }, "Auth failed");
    return reply.code(401).send({
      error: message,
      code: "UNAUTHORIZED",
    });
  }
}

/**
 * Same as authOptional but requires a user (rejects service role). Use for session/start and sessions/latest.
 */
export async function authRequireUser(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  await authOptional(request, reply);
  if (reply.sent) return;
  if (request.auth?.userId == null) {
    return reply.code(403).send({
      error: "User authentication required",
      code: "FORBIDDEN",
    });
  }
}
