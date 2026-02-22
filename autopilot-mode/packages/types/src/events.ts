/**
 * Event types, payload shapes, and zod validators for the event stream.
 */

import { z } from "zod";

// ─── Event type literals ───────────────────────────────────────────────────

export const EVENT_TYPES = [
  "session.started",
  "session.ended",
  "corporate.message.drafted",
  "corporate.message.sent",
  "founder.project.created",
  "founder.project.deployed",
  "approval.requested",
  "approval.approved",
  "approval.rejected",
  "system.alert",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

// ─── Payload schemas (zod) ──────────────────────────────────────────────────

export const SessionStartedPayloadSchema = z.object({
  name: z.string().optional(),
});
export type SessionStartedPayload = z.infer<typeof SessionStartedPayloadSchema>;

export const SessionEndedPayloadSchema = z.object({
  reason: z.string().optional(),
});
export type SessionEndedPayload = z.infer<typeof SessionEndedPayloadSchema>;

export const CorporateMessageDraftedPayloadSchema = z.object({
  draft_id: z.string().optional(),
  subject: z.string().optional(),
  body_preview: z.string().max(500).optional(),
});
export type CorporateMessageDraftedPayload = z.infer<
  typeof CorporateMessageDraftedPayloadSchema
>;

export const CorporateMessageSentPayloadSchema = z.object({
  message_id: z.string().optional(),
  to: z.string().optional(),
  subject: z.string().optional(),
});
export type CorporateMessageSentPayload = z.infer<
  typeof CorporateMessageSentPayloadSchema
>;

export const FounderProjectCreatedPayloadSchema = z.object({
  project_id: z.string().optional(),
  name: z.string().optional(),
  repo_url: z.string().url().optional(),
});
export type FounderProjectCreatedPayload = z.infer<
  typeof FounderProjectCreatedPayloadSchema
>;

export const FounderProjectDeployedPayloadSchema = z.object({
  project_id: z.string().optional(),
  environment: z.string().optional(),
  url: z.string().url().optional(),
});
export type FounderProjectDeployedPayload = z.infer<
  typeof FounderProjectDeployedPayloadSchema
>;

export const ApprovalRequestedPayloadSchema = z.object({
  approval_id: z.string().optional(),
  item_type: z.string().optional(),
  summary: z.string().optional(),
});
export type ApprovalRequestedPayload = z.infer<
  typeof ApprovalRequestedPayloadSchema
>;

export const ApprovalApprovedPayloadSchema = z.object({
  approval_id: z.string().optional(),
  decided_by: z.string().optional(),
});
export type ApprovalApprovedPayload = z.infer<
  typeof ApprovalApprovedPayloadSchema
>;

export const ApprovalRejectedPayloadSchema = z.object({
  approval_id: z.string().optional(),
  decided_by: z.string().optional(),
  reason: z.string().optional(),
});
export type ApprovalRejectedPayload = z.infer<
  typeof ApprovalRejectedPayloadSchema
>;

export const SystemAlertPayloadSchema = z.object({
  code: z.string().optional(),
  message: z.string(),
  details: z.record(z.unknown()).optional(),
});
export type SystemAlertPayload = z.infer<typeof SystemAlertPayloadSchema>;

// ─── Union of all payload schemas (discriminated by event_type) ─────────────

export const EventPayloadSchema = z.discriminatedUnion("event_type", [
  z.object({
    event_type: z.literal("session.started"),
    payload: SessionStartedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("session.ended"),
    payload: SessionEndedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("corporate.message.drafted"),
    payload: CorporateMessageDraftedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("corporate.message.sent"),
    payload: CorporateMessageSentPayloadSchema,
  }),
  z.object({
    event_type: z.literal("founder.project.created"),
    payload: FounderProjectCreatedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("founder.project.deployed"),
    payload: FounderProjectDeployedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("approval.requested"),
    payload: ApprovalRequestedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("approval.approved"),
    payload: ApprovalApprovedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("approval.rejected"),
    payload: ApprovalRejectedPayloadSchema,
  }),
  z.object({
    event_type: z.literal("system.alert"),
    payload: SystemAlertPayloadSchema,
  }),
]);

export type EventPayload = z.infer<typeof EventPayloadSchema>;

// ─── Event envelope ───────────────────────────────────────────────────────

const BaseEnvelopeSchema = z.object({
  id: z.string().uuid(),
  timestamp: z.string().datetime({ offset: true }),
  session_id: z.string().uuid().nullable(),
});

export const EventEnvelopeSchema = BaseEnvelopeSchema.and(
  z.object({
    event_type: z.enum(EVENT_TYPES),
    payload: z.record(z.string(), z.unknown()),
  })
);

/** Typed envelope: payload narrows by event_type */
export type EventEnvelope =
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "session.started";
      payload: SessionStartedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "session.ended";
      payload: SessionEndedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "corporate.message.drafted";
      payload: CorporateMessageDraftedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "corporate.message.sent";
      payload: CorporateMessageSentPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "founder.project.created";
      payload: FounderProjectCreatedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "founder.project.deployed";
      payload: FounderProjectDeployedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "approval.requested";
      payload: ApprovalRequestedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "approval.approved";
      payload: ApprovalApprovedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "approval.rejected";
      payload: ApprovalRejectedPayload;
    })
  | (z.infer<typeof BaseEnvelopeSchema> & {
      event_type: "system.alert";
      payload: SystemAlertPayload;
    });

const PAYLOAD_SCHEMAS: Record<EventType, z.ZodType> = {
  "session.started": SessionStartedPayloadSchema,
  "session.ended": SessionEndedPayloadSchema,
  "corporate.message.drafted": CorporateMessageDraftedPayloadSchema,
  "corporate.message.sent": CorporateMessageSentPayloadSchema,
  "founder.project.created": FounderProjectCreatedPayloadSchema,
  "founder.project.deployed": FounderProjectDeployedPayloadSchema,
  "approval.requested": ApprovalRequestedPayloadSchema,
  "approval.approved": ApprovalApprovedPayloadSchema,
  "approval.rejected": ApprovalRejectedPayloadSchema,
  "system.alert": SystemAlertPayloadSchema,
};

/** Parse and validate envelope + payload by event_type. */
export function parseEventEnvelope(data: unknown): EventEnvelope {
  const raw = EventEnvelopeSchema.parse(data);
  const payload = PAYLOAD_SCHEMAS[raw.event_type].parse(raw.payload);
  return {
    id: raw.id,
    timestamp: raw.timestamp,
    session_id: raw.session_id,
    event_type: raw.event_type,
    payload,
  } as EventEnvelope;
}

/** Safe parse: returns success with typed envelope or error. */
export function safeParseEventEnvelope(
  data: unknown
): z.SafeParseReturnType<unknown, EventEnvelope> {
  const envelopeResult = EventEnvelopeSchema.safeParse(data);
  if (!envelopeResult.success) return envelopeResult;
  const raw = envelopeResult.data;
  const payloadResult = PAYLOAD_SCHEMAS[raw.event_type].safeParse(raw.payload);
  if (!payloadResult.success) {
    return {
      success: false,
      error: payloadResult.error,
    } as z.SafeParseReturnType<unknown, EventEnvelope>;
  }
  return {
    success: true,
    data: {
      id: raw.id,
      timestamp: raw.timestamp,
      session_id: raw.session_id,
      event_type: raw.event_type,
      payload: payloadResult.data,
    } as EventEnvelope,
  };
}
