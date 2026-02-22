/**
 * Shared types for autopilot-mode monorepo.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json };

// Event types and validators
export {
  EVENT_TYPES,
  EventEnvelopeSchema,
  EventPayloadSchema,
  SessionStartedPayloadSchema,
  SessionEndedPayloadSchema,
  CorporateMessageDraftedPayloadSchema,
  CorporateMessageSentPayloadSchema,
  FounderProjectCreatedPayloadSchema,
  FounderProjectDeployedPayloadSchema,
  ApprovalRequestedPayloadSchema,
  ApprovalApprovedPayloadSchema,
  ApprovalRejectedPayloadSchema,
  SystemAlertPayloadSchema,
  parseEventEnvelope,
  safeParseEventEnvelope,
} from "./events";

export type {
  EventType,
  EventEnvelope,
  EventPayload,
  SessionStartedPayload,
  SessionEndedPayload,
  CorporateMessageDraftedPayload,
  CorporateMessageSentPayload,
  FounderProjectCreatedPayload,
  FounderProjectDeployedPayload,
  ApprovalRequestedPayload,
  ApprovalApprovedPayload,
  ApprovalRejectedPayload,
  SystemAlertPayload,
} from "./events";
