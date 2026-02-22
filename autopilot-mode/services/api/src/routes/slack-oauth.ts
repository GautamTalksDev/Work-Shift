/**
 * Slack OAuth: start (redirect to Slack) and callback (exchange code, store token).
 * Set SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, and redirect URI in Slack app config.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { encrypt } from "../lib/encryption.js";
import { config } from "../config.js";
import { getServiceClient } from "../lib/supabase.js";
import { getClientForRequest } from "../lib/supabase.js";

const SLACK_AUTH_URL = "https://slack.com/oauth/v2/authorize";
const SLACK_TOKEN_URL = "https://slack.com/api/oauth.v2.access";
const SCOPES = "chat:write,channels:read,channels:join,users:read";

function getRedirectUri(request: FastifyRequest): string {
  const proto = request.headers["x-forwarded-proto"] ?? "http";
  const host = request.headers["x-forwarded-host"] ?? request.hostname ?? "localhost:4000";
  return `${proto}://${host}/v1/slack/oauth/callback`;
}

export async function slackOAuthRoutes(app: FastifyInstance): Promise<void> {
  /**
   * GET /v1/slack/oauth/start
   * Redirects to Slack OAuth. Auth via Authorization header or ?token= (for dashboard redirect).
   */
  app.get<{ Querystring: { token?: string } }>(
    "/v1/slack/oauth/start",
    async (
      request: FastifyRequest<{ Querystring: { token?: string } }>,
      reply: FastifyReply
    ) => {
      const clientId = config.slackClientId;
      if (!clientId) {
        return reply.code(503).send({
          error: "Slack OAuth not configured (SLACK_CLIENT_ID)",
          code: "CONFIG_MISSING",
        });
      }
      let userId: string | null = null;
      if (request.query.token) {
        const { createSupabaseClientWithAuth } = await import("@autopilot-mode/database");
        const client = createSupabaseClientWithAuth(
          config.supabase.url,
          config.supabase.anonKey,
          request.query.token
        );
        const { data: { user }, error } = await client.auth.getUser(request.query.token);
        if (!error && user?.id) userId = user.id;
      } else if (request.headers.authorization) {
        try {
          const { userId: uid } = await getClientForRequest(request.headers.authorization);
          userId = uid;
        } catch {
          // ignore
        }
      }
      if (!userId) {
        return reply.code(401).send({
          error: "Authentication required (Authorization header or ?token=)",
          code: "UNAUTHORIZED",
        });
      }
      const redirectUri = getRedirectUri(request);
      const state = Buffer.from(JSON.stringify({ userId, redirectUri })).toString("base64url");
      const url = new URL(SLACK_AUTH_URL);
      url.searchParams.set("client_id", clientId);
      url.searchParams.set("scope", SCOPES);
      url.searchParams.set("redirect_uri", redirectUri);
      url.searchParams.set("state", state);
      return reply.redirect(302, url.toString());
    }
  );

  /**
   * GET /v1/slack/oauth/callback
   * No auth - Slack redirects here with code and state. We exchange code for token and store for user from state.
   */
  app.get<{
    Querystring: { code?: string; state?: string; error?: string };
  }>(
    "/v1/slack/oauth/callback",
    async (
      request: FastifyRequest<{ Querystring: { code?: string; state?: string; error?: string } }>,
      reply: FastifyReply
    ) => {
      const { code, state, error } = request.query;
      const dashboardOrigin = process.env["DASHBOARD_ORIGIN"] ?? "http://localhost:3000";
      if (error) {
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=denied`);
      }
      if (!code || !state) {
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=missing`);
      }
      let userId: string;
      try {
        const decoded = JSON.parse(Buffer.from(state, "base64url").toString()) as { userId?: string };
        if (!decoded.userId) throw new Error("Invalid state");
        userId = decoded.userId;
      } catch {
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=invalid`);
      }
      const clientSecret = config.slackClientSecret;
      if (!clientSecret) {
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=config`);
      }
      const redirectUri = getRedirectUri(request);
      const tokenRes = await fetch(SLACK_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: config.slackClientId!,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
        }),
      });
      const tokenData = (await tokenRes.json()) as { ok?: boolean; access_token?: string; team?: { id?: string }; error?: string };
      if (!tokenData.ok || !tokenData.access_token) {
        request.log.warn({ err: tokenData.error }, "Slack OAuth token exchange failed");
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=exchange`);
      }
      const encryptionKey = config.encryptionKey;
      if (!encryptionKey) {
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=encrypt`);
      }
      let encrypted: string;
      try {
        encrypted = encrypt(tokenData.access_token, encryptionKey);
      } catch {
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=encrypt`);
      }
      const workspaceId = (tokenData.team?.id as string) ?? "default";
      const client = getServiceClient();
      const { error: upsertErr } = await client
        .from("slack_workspace_tokens")
        .upsert(
          {
            user_id: userId,
            workspace_id: workspaceId,
            encrypted_bot_token: encrypted,
            updated_at: new Date().toISOString(),
          } as never,
          { onConflict: "user_id,workspace_id" }
        );
      if (upsertErr) {
        request.log.error({ err: upsertErr }, "Failed to save Slack token");
        return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=save`);
      }
      return reply.redirect(302, `${dashboardOrigin}/settings?slack_oauth=success`);
    }
  );
}
