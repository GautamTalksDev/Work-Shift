/**
 * Maps event_type to agent label, icon name, and human-readable description.
 * Used by the mission-control Live feed.
 */

import type { EventStreamRow } from "@autopilot-mode/database";
import {
  MessageSquare,
  CheckSquare,
  Rocket,
  AlertCircle,
  Play,
  Square,
  type LucideIcon,
} from "lucide-react";

export type AgentId = "corporate" | "approval" | "founder" | "system" | "session";

export interface EventMeta {
  agentId: AgentId;
  agentLabel: string;
  Icon: LucideIcon;
  description: string;
}

const EMPTY_PAYLOAD: Record<string, unknown> = {};

function getPayload(event: EventStreamRow): Record<string, unknown> {
  if (event.payload && typeof event.payload === "object" && !Array.isArray(event.payload)) {
    return event.payload as Record<string, unknown>;
  }
  return EMPTY_PAYLOAD;
}

function channel(p: Record<string, unknown>): string {
  const c = p["channel"];
  return typeof c === "string" ? c : "";
}

function describeSessionStarted(_p: Record<string, unknown>): string {
  return "Session started.";
}

function describeSessionEnded(p: Record<string, unknown>): string {
  const reason = p["reason"];
  return typeof reason === "string" && reason
    ? `Session ended: ${reason}`
    : "Session ended.";
}

function describeCorporateDrafted(p: Record<string, unknown>): string {
  const ch = channel(p);
  const preview = p["body_preview"] ?? p["subject"];
  const text = typeof preview === "string" ? preview.slice(0, 80) : "";
  if (ch && text) return `Drafted message for ${ch}: "${text}${text.length >= 80 ? "…" : ""}"`;
  if (ch) return `Drafted message for ${ch}.`;
  return "Slack draft agent drafted a message.";
}

function describeCorporateSent(p: Record<string, unknown>): string {
  const ch = channel(p);
  return ch ? `Message sent to ${ch}.` : "Message sent to Slack.";
}

function describeApprovalRequested(p: Record<string, unknown>): string {
  const summary = p["summary"];
  const id = p["approval_id"];
  if (typeof summary === "string" && summary) return `Approval requested: ${summary.slice(0, 60)}.`;
  if (typeof id === "string") return "Approval requested.";
  return "Approval agent requested your decision.";
}

function describeApprovalApproved(p: Record<string, unknown>): string {
  return "Approval approved; action executed.";
}

function describeApprovalRejected(p: Record<string, unknown>): string {
  const reason = p["reason"];
  return typeof reason === "string" && reason
    ? `Approval rejected: ${reason.slice(0, 60)}.`
    : "Approval rejected.";
}

function describeFounderCreated(p: Record<string, unknown>): string {
  const name = p["name"];
  return typeof name === "string" && name
    ? `Project created: ${name}.`
    : "Founder agent created a project.";
}

function describeFounderDeployed(p: Record<string, unknown>): string {
  const url = p["url"];
  return typeof url === "string" ? `Project deployed: ${url}` : "Project deployed.";
}

function describeSystemAlert(p: Record<string, unknown>): string {
  const msg = p["message"];
  return typeof msg === "string" ? msg : "System alert.";
}

export function getEventMeta(event: EventStreamRow): EventMeta {
  const p = getPayload(event);
  const t = event.event_type;

  switch (t) {
    case "session.started":
      return {
        agentId: "session",
        agentLabel: "Session",
        Icon: Play,
        description: describeSessionStarted(p),
      };
    case "session.ended":
      return {
        agentId: "session",
        agentLabel: "Session",
        Icon: Square,
        description: describeSessionEnded(p),
      };
    case "corporate.message.drafted":
    case "corporate.message.sent":
      return {
        agentId: "corporate",
        agentLabel: "Corporate / Slack",
        Icon: MessageSquare,
        description:
          t === "corporate.message.sent"
            ? describeCorporateSent(p)
            : describeCorporateDrafted(p),
      };
    case "approval.requested":
    case "approval.approved":
    case "approval.rejected":
      return {
        agentId: "approval",
        agentLabel: "Approval",
        Icon: CheckSquare,
        description:
          t === "approval.requested"
            ? describeApprovalRequested(p)
            : t === "approval.approved"
              ? describeApprovalApproved(p)
              : describeApprovalRejected(p),
      };
    case "founder.project.created":
      return {
        agentId: "founder",
        agentLabel: "Founder",
        Icon: Rocket,
        description: describeFounderCreated(p),
      };
    case "founder.project.deployed":
      return {
        agentId: "founder",
        agentLabel: "Founder",
        Icon: Rocket,
        description: describeFounderDeployed(p),
      };
    case "system.alert":
      return {
        agentId: "system",
        agentLabel: "System",
        Icon: AlertCircle,
        description: describeSystemAlert(p),
      };
    default:
      return {
        agentId: "system",
        agentLabel: "System",
        Icon: AlertCircle,
        description: t.replace(/\./g, " "),
      };
  }
}

export function getPayloadSummary(event: EventStreamRow): { label: string; value: string }[] {
  const p = getPayload(event);
  const out: { label: string; value: string }[] = [];
  if (p["channel"]) out.push({ label: "Channel", value: String(p["channel"]) });
  if (p["approval_id"]) out.push({ label: "Approval", value: String(p["approval_id"]).slice(0, 8) });
  if (p["body_preview"]) out.push({ label: "Preview", value: String(p["body_preview"]).slice(0, 100) });
  if (p["subject"]) out.push({ label: "Subject", value: String(p["subject"]).slice(0, 60) });
  if (p["url"]) out.push({ label: "URL", value: String(p["url"]) });
  if (p["message"]) out.push({ label: "Message", value: String(p["message"]).slice(0, 120) });
  return out;
}
