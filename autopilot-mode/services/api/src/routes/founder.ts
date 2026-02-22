/**
 * Founder pipeline: generate SaaS spec, store as draft, emit event; optional Stripe product creation.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type {
  Database,
  LaunchedProjectInsert,
  EventStreamInsert,
  SupabaseClient,
} from "@autopilot-mode/database";
import { authRequireUser } from "../lib/auth.js";
import { runFounderPipeline } from "../lib/founder-ai.js";
import { config } from "../config.js";
import { incrementUsage } from "./usage.js";
import Stripe from "stripe";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function founderRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /v1/founder/generate
   * Body: { session_id, category }
   * Generates 5 ideas, picks best, produces spec; stores in launched_projects (status=draft), emits founder.project.created.
   */
  app.post<{
    Body: { session_id?: string; category?: string };
  }>(
    "/v1/founder/generate",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Body: { session_id?: string; category?: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.body?.session_id;
      const category = request.body?.category;

      if (typeof sessionId !== "string" || !UUID_REGEX.test(sessionId)) {
        return reply.code(400).send({
          error: "Valid session_id (UUID) is required",
          code: "VALIDATION_ERROR",
        });
      }
      const categoryStr = typeof category === "string" && category.trim() ? category.trim() : "SaaS";
      // Prefer OpenRouter when set; if only OPENAI_API_KEY is set but it looks like OpenRouter (sk-or-), use OpenRouter.
      const openRouterKey = config.openRouterApiKey ?? (config.openaiApiKey?.startsWith("sk-or-") ? config.openaiApiKey : undefined);
      const apiKey = openRouterKey ?? config.openaiApiKey;
      if (!apiKey) {
        return reply.code(503).send({
          error: "Founder pipeline not configured (set OPENAI_API_KEY or OPENROUTER_API_KEY)",
          code: "CONFIG_MISSING",
        });
      }

      const client = request.supabase! as SupabaseClient<Database>;

      // Ensure session exists and user owns it (RLS)
      const { data: session, error: sessionErr } = await client
        .from("autopilot_sessions")
        .select("id")
        .eq("id", sessionId)
        .single();
      if (sessionErr || !session) {
        return reply.code(404).send({
          error: "Session not found",
          code: "NOT_FOUND",
        });
      }

      let spec;
      try {
        spec = await runFounderPipeline(categoryStr, apiKey);
      } catch (e) {
        request.log.warn({ err: e, category: categoryStr }, "Founder pipeline failed");
        return reply.code(502).send({
          error: e instanceof Error ? e.message : "AI generation failed",
          code: "FOUNDER_GENERATE_FAILED",
        });
      }

      const payload = {
        status: "draft",
        social_metrics: {} as Record<string, unknown>,
        tagline: spec.tagline,
        problem: spec.problem,
        audience: spec.audience,
        features: spec.features,
        pricing_tier: spec.pricing_tier,
        launch_copy: spec.launch_copy,
      };

      const insertRow: LaunchedProjectInsert = {
        session_id: sessionId,
        name: spec.name,
        payload: payload as LaunchedProjectInsert["payload"],
      };
      const { data: project, error: insertErr } = await client
        .from("launched_projects")
        .insert(insertRow as never)
        .select("id, name, payload, created_at")
        .single();
      if (insertErr || !project) {
        request.log.error({ err: insertErr }, "Failed to insert launched_project");
        return reply.code(500).send({
          error: "Failed to save project",
          code: "PROJECT_SAVE_FAILED",
          details: insertErr?.message,
        });
      }
      const projectRow = project as { id: string; name: string; payload: unknown; created_at: string };

      const eventRow: EventStreamInsert = {
        session_id: sessionId,
        event_type: "founder.project.created",
        payload: {
          project_id: projectRow.id,
          name: projectRow.name,
          status: "draft",
        } as EventStreamInsert["payload"],
        created_at: new Date().toISOString(),
      };
      await client.from("events_stream").insert(eventRow as never);
      await incrementUsage(client, request.auth!.userId!, "founder_generates_count").catch(() => {});

      request.log.info({ projectId: projectRow.id, sessionId }, "Founder project created");
      return reply.code(201).send({
        id: projectRow.id,
        name: projectRow.name,
        payload: projectRow.payload,
        created_at: projectRow.created_at,
      });
    }
  );

  /**
   * GET /v1/founder/projects?session_id=<uuid>
   * Returns launched_projects for the session (user must own session via RLS).
   */
  app.get<{
    Querystring: { session_id?: string };
  }>(
    "/v1/founder/projects",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Querystring: { session_id?: string } }>,
      reply: FastifyReply
    ) => {
      const sessionId = request.query.session_id;
      if (!sessionId || typeof sessionId !== "string" || !UUID_REGEX.test(sessionId)) {
        return reply.code(400).send({
          error: "Valid session_id (UUID) query is required",
          code: "VALIDATION_ERROR",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("launched_projects")
        .select("id, session_id, name, payload, created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false });
      if (error) {
        request.log.error({ err: error, sessionId }, "Failed to fetch founder projects");
        return reply.code(500).send({
          error: "Failed to fetch projects",
          code: "PROJECTS_FETCH_FAILED",
          details: error.message,
        });
      }
      return reply.send({ projects: data ?? [] });
    }
  );

  /**
   * GET /v1/founder/projects/:id
   * Returns a single project by id (user must own session via RLS).
   */
  app.get<{ Params: { id: string } }>(
    "/v1/founder/projects/:id",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const projectId = request.params.id;
      if (!UUID_REGEX.test(projectId)) {
        return reply.code(400).send({
          error: "Valid project id (UUID) is required",
          code: "VALIDATION_ERROR",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("launched_projects")
        .select("id, session_id, name, payload, created_at")
        .eq("id", projectId)
        .single();
      if (error || !data) {
        return reply.code(404).send({
          error: "Project not found",
          code: "NOT_FOUND",
        });
      }
      return reply.send(data);
    }
  );

  /**
   * POST /v1/founder/projects/:id/create-stripe-product
   * Creates a Stripe product (and optional default price) from the project spec.
   * Uses STRIPE_MODE (test/live); requires STRIPE_SECRET_KEY.
   */
  app.post<{ Params: { id: string }; Body: { create_price?: boolean; amount_cents?: number } }>(
    "/v1/founder/projects/:id/create-stripe-product",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: { create_price?: boolean; amount_cents?: number } }>,
      reply: FastifyReply
    ) => {
      const projectId = request.params.id;
      if (!UUID_REGEX.test(projectId)) {
        return reply.code(400).send({
          error: "Valid project id (UUID) is required",
          code: "VALIDATION_ERROR",
        });
      }
      const stripeKey = config.stripeSecretKey;
      if (!stripeKey) {
        return reply.code(503).send({
          error: "Stripe not configured (set STRIPE_SECRET_KEY). Use test mode for demos.",
          code: "CONFIG_MISSING",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data: project, error: projErr } = await client
        .from("launched_projects")
        .select("id, name, payload")
        .eq("id", projectId)
        .single();
      if (projErr || !project) {
        return reply.code(404).send({ error: "Project not found", code: "NOT_FOUND" });
      }
      const payload = (project as { payload?: Record<string, unknown> }).payload ?? {};
      const name =
        (payload["name"] as string) ?? (project as { name: string })["name"] ?? "Founder product";
      const description = (payload["tagline"] as string) ?? (payload["problem"] as string) ?? "";
      const createPrice = request.body?.create_price !== false;
      const amountCents = request.body?.amount_cents ?? 999; // default $9.99 for demo

      const stripe = new Stripe(stripeKey);
      try {
        const product = await stripe.products.create({
          name: String(name).slice(0, 500),
          description: String(description).slice(0, 500) || undefined,
          metadata: { founder_project_id: projectId, autopilot_mode: "1" },
        });
        let priceId: string | null = null;
        if (createPrice && amountCents > 0) {
          const price = await stripe.prices.create({
            product: product.id,
            unit_amount: amountCents,
            currency: "usd",
            metadata: { founder_project_id: projectId },
          });
          priceId = price.id;
        }
        request.log.info(
          { projectId, stripeProductId: product.id, stripeMode: config.stripeMode },
          "Stripe product created from Founder spec"
        );
        return reply.send({
          product_id: product.id,
          price_id: priceId,
          mode: config.stripeMode,
        });
      } catch (e) {
        const err = e as Error & { type?: string };
        request.log.warn({ err, projectId }, "Stripe product creation failed");
        return reply.code(502).send({
          error: err.message ?? "Stripe API error",
          code: "STRIPE_CREATE_FAILED",
        });
      }
    }
  );

  /**
   * POST /v1/founder/projects/:id/deploy
   * Triggers Vercel deploy hook (one-click deploy). Requires VERCEL_DEPLOY_HOOK_URL.
   */
  app.post<{ Params: { id: string } }>(
    "/v1/founder/projects/:id/deploy",
    { preHandler: authRequireUser },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const projectId = request.params.id;
      if (!UUID_REGEX.test(projectId)) {
        return reply.code(400).send({
          error: "Valid project id (UUID) is required",
          code: "VALIDATION_ERROR",
        });
      }
      const deployHookUrl = config.vercelDeployHookUrl;
      if (!deployHookUrl) {
        return reply.code(503).send({
          error: "Deploy not configured (set VERCEL_DEPLOY_HOOK_URL)",
          code: "CONFIG_MISSING",
        });
      }
      const client = request.supabase! as SupabaseClient<Database>;
      const { data: project, error: projErr } = await client
        .from("launched_projects")
        .select("id")
        .eq("id", projectId)
        .single();
      if (projErr || !project) {
        return reply.code(404).send({ error: "Project not found", code: "NOT_FOUND" });
      }
      try {
        const res = await fetch(deployHookUrl, { method: "POST" });
        const ok = res.ok;
        const body = await res.text();
        let job: { id?: string; url?: string } | null = null;
        try {
          job = JSON.parse(body) as { id?: string; url?: string };
        } catch {
          // ignore
        }
        request.log.info({ projectId, status: res.status, jobId: job?.id }, "Vercel deploy triggered");
        return reply.send({
          triggered: ok,
          status: res.status,
          job_id: job?.id ?? undefined,
          url: job?.url ?? undefined,
        });
      } catch (e) {
        request.log.warn({ err: e, projectId }, "Deploy hook failed");
        return reply.code(502).send({
          error: e instanceof Error ? e.message : "Deploy failed",
          code: "DEPLOY_FAILED",
        });
      }
    }
  );
}
