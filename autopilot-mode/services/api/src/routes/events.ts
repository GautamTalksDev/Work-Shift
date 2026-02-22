/**
 * Event ingest: validate EventEnvelope, insert with server timestamp.
 * GET latest events for a session.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { Database, EventStreamInsert, SupabaseClient } from "@autopilot-mode/database";
import { safeParseEventEnvelope } from "@autopilot-mode/types";
import { authOptional } from "../lib/auth.js";

const EVENTS_LATEST_LIMIT = 50;

export async function eventsRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /v1/events
   * Validates body as EventEnvelope (zod), inserts into events_stream with server timestamp.
   * Accepts user JWT (RLS applies) or service role (worker inserts).
   */
  app.post(
    "/v1/events",
    { preHandler: authOptional },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const parsed = safeParseEventEnvelope(body);
      if (!parsed.success) {
        request.log.warn({ issues: parsed.error.issues }, "Event validation failed");
        return reply.code(400).send({
          error: "Invalid event payload",
          code: "VALIDATION_ERROR",
          details: parsed.error.issues,
        });
      }
      const envelope = parsed.data;
      const serverTimestamp = new Date().toISOString();
      const row: EventStreamInsert = {
        session_id: envelope.session_id,
        event_type: envelope.event_type,
        payload: (envelope.payload ?? {}) as EventStreamInsert["payload"],
        created_at: serverTimestamp,
      };
      const client = request.supabase! as SupabaseClient<Database>;
      const { data, error } = await client
        .from("events_stream")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .insert(row as any)
        .select("id, session_id, event_type, payload, created_at")
        .single();
      if (error) {
        request.log.error({ err: error, eventType: envelope.event_type }, "Failed to insert event");
        return reply.code(500).send({
          error: "Failed to insert event",
          code: "EVENT_INSERT_FAILED",
          details: error.message,
        });
      }
      const event = data as { id: string; session_id: string | null; event_type: string; payload: unknown; created_at: string };
      request.log.info(
        { eventId: event.id, sessionId: envelope.session_id, eventType: envelope.event_type },
        "Event inserted"
      );
      return reply.code(201).send(event);
    }
  );

  /**
   * GET /v1/events/latest?session_id=<uuid>
   * Returns last 50 events for the given session_id.
   * User: RLS ensures session belongs to user. Service role: any session.
   */
  app.get<{
    Querystring: { session_id?: string };
  }>(
    "/v1/events/latest",
    { preHandler: authOptional },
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
        .from("events_stream")
        .select("id, session_id, event_type, payload, created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(EVENTS_LATEST_LIMIT);
      if (error) {
        request.log.error({ err: error, sessionId }, "Failed to fetch events");
        return reply.code(500).send({
          error: "Failed to fetch events",
          code: "EVENTS_FETCH_FAILED",
          details: error.message,
        });
      }
      return reply.send({ events: data ?? [] });
    }
  );
}
