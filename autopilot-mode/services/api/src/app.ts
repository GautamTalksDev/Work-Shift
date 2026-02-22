/**
 * Builds the Fastify app (used by index and tests). Does not call listen().
 */

import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import * as Sentry from "@sentry/node";
import { config } from "./config.js";
import { getAnonClient } from "./lib/supabase.js";
import { sessionsRoutes } from "./routes/sessions.js";
import { eventsRoutes } from "./routes/events.js";
import { approvalsRoutes } from "./routes/approvals.js";
import { settingsRoutes } from "./routes/settings.js";
import { founderRoutes } from "./routes/founder.js";
import { auditLogRoutes } from "./routes/audit-log.js";
import { usageRoutes } from "./routes/usage.js";
import { slackOAuthRoutes } from "./routes/slack-oauth.js";
import { notificationsRoutes } from "./routes/notifications.js";
import { sessionMembersRoutes } from "./routes/session-members.js";

const sentryDsn = process.env["SENTRY_DSN"];
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    tracesSampleRate: 0.1,
  });
}

const corsOriginsEnv = process.env["CORS_ORIGINS"];
const allowedOriginList =
  corsOriginsEnv
    ? corsOriginsEnv.split(",").map((o) => o.trim()).filter(Boolean)
    : [];

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env["LOG_LEVEL"] ?? "info",
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: request.url,
          };
        },
        res(reply) {
          return { statusCode: reply.statusCode };
        },
      },
    },
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return cb(null, true);
      if (allowedOriginList.length && allowedOriginList.includes(origin)) return cb(null, true);
      cb(null, false);
    },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
});

await app.register(rateLimit, {
  max: Number(process.env["RATE_LIMIT_MAX"]) || 120,
  timeWindow: 60_000,
});

  app.addHook("onRequest", async (_request, reply) => {
    (reply as unknown as { _startTime?: number })._startTime = Date.now();
  });
  app.addHook("onResponse", async (request, reply) => {
    const start = (reply as unknown as { _startTime?: number })._startTime;
    if (typeof start === "number") {
      request.log.info(
        { method: request.method, url: request.url, statusCode: reply.statusCode, durationMs: Date.now() - start },
        "request"
      );
    }
  });

  app.setErrorHandler((err: unknown, request, reply) => {
    const e = err instanceof Error ? err : new Error(String(err));
    request.log.error({ err: e, req: request }, "Request error");
    if (sentryDsn) {
      Sentry.captureException(e);
    }
    const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
    const code =
      (err as { code?: string }).code ??
      (statusCode >= 500 ? "INTERNAL_ERROR" : "BAD_REQUEST");
    void reply.code(statusCode).send({
      error: e.message ?? "Internal server error",
      code,
    });
  });

  app.get("/", async (_request, reply) => {
    return reply.send({
      name: "autopilot-mode-api",
      status: "ok",
      health: "/health",
      v1: "/v1/...",
    });
  });

  app.get("/health", async (request, reply) => {
    const deps: Record<string, string> = {};
    let healthy = true;
    try {
      const client = getAnonClient();
      const { error } = await client.from("autopilot_sessions").select("id").limit(1).maybeSingle();
      if (error) {
        deps["supabase"] = error.message;
        healthy = false;
      } else {
        deps["supabase"] = "ok";
      }
    } catch (e) {
      request.log.warn({ err: e }, "Health check: Supabase unreachable");
      deps["supabase"] = e instanceof Error ? e.message : "unreachable";
      healthy = false;
    }
    if (!healthy) {
      return reply.code(503).send({ status: "degraded", deps });
    }
    return reply.send({ status: "ok", deps });
  });

  await app.register(sessionsRoutes);
  await app.register(eventsRoutes);
  await app.register(approvalsRoutes);
  await app.register(settingsRoutes);
  await app.register(founderRoutes);
  await app.register(auditLogRoutes);
  await app.register(usageRoutes);
  await app.register(slackOAuthRoutes);
  await app.register(notificationsRoutes);
  await app.register(sessionMembersRoutes);

  return app;
}
