import { describe, it, expect } from "vitest";
import {
  EventEnvelopeSchema,
  parseEventEnvelope,
  safeParseEventEnvelope,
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
  EVENT_TYPES,
} from "./events";

const validEnvelopeBase = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  timestamp: "2024-02-16T12:00:00.000Z",
  session_id: "550e8400-e29b-41d4-a716-446655440001",
};

describe("payload schemas", () => {
  it("session.started accepts optional name", () => {
    expect(SessionStartedPayloadSchema.parse({})).toEqual({});
    expect(SessionStartedPayloadSchema.parse({ name: "My Session" })).toEqual({
      name: "My Session",
    });
  });

  it("session.ended accepts optional reason", () => {
    expect(SessionEndedPayloadSchema.parse({})).toEqual({});
    expect(SessionEndedPayloadSchema.parse({ reason: "done" })).toEqual({
      reason: "done",
    });
  });

  it("corporate.message.drafted accepts draft_id, subject, body_preview", () => {
    const payload = {
      draft_id: "d1",
      subject: "Re: Q4",
      body_preview: "Hi team...",
    };
    expect(CorporateMessageDraftedPayloadSchema.parse(payload)).toEqual(payload);
    expect(CorporateMessageDraftedPayloadSchema.parse({})).toEqual({});
  });

  it("corporate.message.drafted rejects body_preview over 500 chars", () => {
    expect(() =>
      CorporateMessageDraftedPayloadSchema.parse({
        body_preview: "x".repeat(501),
      })
    ).toThrow();
  });

  it("corporate.message.sent accepts message_id, to, subject", () => {
    const payload = {
      message_id: "m1",
      to: "founder@co.com",
      subject: "Deck",
    };
    expect(CorporateMessageSentPayloadSchema.parse(payload)).toEqual(payload);
  });

  it("founder.project.created accepts project_id, name, repo_url", () => {
    const payload = {
      project_id: "p1",
      name: "API",
      repo_url: "https://github.com/org/repo",
    };
    expect(FounderProjectCreatedPayloadSchema.parse(payload)).toEqual(payload);
  });

  it("founder.project.created rejects invalid repo_url", () => {
    expect(() =>
      FounderProjectCreatedPayloadSchema.parse({ repo_url: "not-a-url" })
    ).toThrow();
  });

  it("founder.project.deployed accepts project_id, environment, url", () => {
    const payload = {
      project_id: "p1",
      environment: "production",
      url: "https://app.example.com",
    };
    expect(FounderProjectDeployedPayloadSchema.parse(payload)).toEqual(payload);
  });

  it("approval.requested accepts approval_id, item_type, summary", () => {
    const payload = {
      approval_id: "a1",
      item_type: "contract",
      summary: "Sign NDA",
    };
    expect(ApprovalRequestedPayloadSchema.parse(payload)).toEqual(payload);
  });

  it("approval.approved accepts approval_id, decided_by", () => {
    const payload = { approval_id: "a1", decided_by: "user-uuid" };
    expect(ApprovalApprovedPayloadSchema.parse(payload)).toEqual(payload);
  });

  it("approval.rejected accepts approval_id, decided_by, reason", () => {
    const payload = {
      approval_id: "a1",
      decided_by: "user-uuid",
      reason: "Out of scope",
    };
    expect(ApprovalRejectedPayloadSchema.parse(payload)).toEqual(payload);
  });

  it("system.alert requires message", () => {
    expect(SystemAlertPayloadSchema.parse({ message: "Disk full" })).toEqual({
      message: "Disk full",
    });
    expect(() => SystemAlertPayloadSchema.parse({})).toThrow();
    const withDetails = {
      message: "Error",
      code: "E1",
      details: { foo: 1 },
    };
    expect(SystemAlertPayloadSchema.parse(withDetails)).toEqual(withDetails);
  });
});

describe("EventEnvelopeSchema", () => {
  it("accepts valid envelope with all required fields", () => {
    const data = {
      ...validEnvelopeBase,
      event_type: "session.started",
      payload: {},
    };
    expect(EventEnvelopeSchema.parse(data)).toEqual(data);
  });

  it("accepts null session_id", () => {
    const data = {
      id: validEnvelopeBase.id,
      timestamp: validEnvelopeBase.timestamp,
      session_id: null,
      event_type: "system.alert",
      payload: { message: "OK" },
    };
    expect(EventEnvelopeSchema.parse(data)).toEqual(data);
  });

  it("rejects invalid uuid for id", () => {
    expect(() =>
      EventEnvelopeSchema.parse({
        ...validEnvelopeBase,
        id: "not-a-uuid",
        event_type: "session.started",
        payload: {},
      })
    ).toThrow();
  });

  it("rejects invalid datetime for timestamp", () => {
    expect(() =>
      EventEnvelopeSchema.parse({
        ...validEnvelopeBase,
        timestamp: "not-a-datetime",
        event_type: "session.started",
        payload: {},
      })
    ).toThrow();
  });

  it("rejects unknown event_type", () => {
    expect(() =>
      EventEnvelopeSchema.parse({
        ...validEnvelopeBase,
        event_type: "unknown.event",
        payload: {},
      })
    ).toThrow();
  });

  it("accepts all EVENT_TYPES as event_type", () => {
    for (const event_type of EVENT_TYPES) {
      const data = {
        ...validEnvelopeBase,
        event_type,
        payload: event_type === "system.alert" ? { message: "x" } : {},
      };
      expect(EventEnvelopeSchema.parse(data).event_type).toBe(event_type);
    }
  });
});

describe("parseEventEnvelope", () => {
  it("returns typed envelope for session.started", () => {
    const data = {
      ...validEnvelopeBase,
      event_type: "session.started",
      payload: { name: "Test" },
    };
    const envelope = parseEventEnvelope(data);
    expect(envelope.event_type).toBe("session.started");
    expect(envelope.payload).toEqual({ name: "Test" });
  });

  it("returns typed envelope for system.alert", () => {
    const data = {
      ...validEnvelopeBase,
      event_type: "system.alert",
      payload: { message: "Failure", code: "ERR" },
    };
    const envelope = parseEventEnvelope(data);
    expect(envelope.event_type).toBe("system.alert");
    expect(envelope.payload.message).toBe("Failure");
    expect(envelope.payload.code).toBe("ERR");
  });

  it("throws on invalid payload for event_type", () => {
    const data = {
      ...validEnvelopeBase,
      event_type: "system.alert",
      payload: {}, // missing required message
    };
    expect(() => parseEventEnvelope(data)).toThrow();
  });

  it("throws on invalid envelope", () => {
    expect(() => parseEventEnvelope({})).toThrow();
    expect(() =>
      parseEventEnvelope({
        ...validEnvelopeBase,
        event_type: "session.started",
        payload: null,
      })
    ).toThrow();
  });
});

describe("safeParseEventEnvelope", () => {
  it("returns success with typed envelope when valid", () => {
    const data = {
      ...validEnvelopeBase,
      event_type: "approval.approved",
      payload: { approval_id: "a1" },
    };
    const result = safeParseEventEnvelope(data);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.event_type).toBe("approval.approved");
      expect(result.data.payload).toEqual({ approval_id: "a1" });
    }
  });

  it("returns error when envelope invalid", () => {
    const result = safeParseEventEnvelope({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  it("returns error when payload invalid for event_type", () => {
    const result = safeParseEventEnvelope({
      ...validEnvelopeBase,
      event_type: "system.alert",
      payload: {},
    });
    expect(result.success).toBe(false);
  });
});
