"use client";

import { Check, Circle, MessageSquare, Send } from "lucide-react";
import type { EventStreamRow } from "@autopilot-mode/database";
import { cn } from "@/lib/utils";

type PipelineStep = "drafted" | "pending" | "approved" | "sent";

interface PipelineStripProps {
  events: EventStreamRow[];
  /** Optional: true when approvals_queue has a pending item (more accurate than events alone). */
  hasPendingApproval?: boolean;
  className?: string;
}

function getPipelineStep(events: EventStreamRow[], hasPending?: boolean): PipelineStep {
  const types = new Set(events.map((e) => e.event_type));
  const lastApproval = [...events].find((e) =>
    e.event_type.startsWith("approval.")
  );
  const pending =
    hasPending ??
    (lastApproval?.event_type === "approval.requested");
  if (types.has("corporate.message.sent")) return "sent";
  if (types.has("approval.approved") && !pending) return "approved";
  if (pending || types.has("approval.requested")) return "pending";
  if (types.has("corporate.message.drafted")) return "drafted";
  return "drafted";
}

const STEPS: { key: PipelineStep; label: string; Icon: typeof MessageSquare }[] = [
  { key: "drafted", label: "Drafted", Icon: MessageSquare },
  { key: "pending", label: "Pending", Icon: Circle },
  { key: "approved", label: "Approved", Icon: Check },
  { key: "sent", label: "Sent", Icon: Send },
];

export function PipelineStrip({ events, hasPendingApproval, className }: PipelineStripProps) {
  const current = getPipelineStep(events, hasPendingApproval);
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-lg border border-border/80 bg-muted/20 px-4 py-2",
        className
      )}
    >
      {STEPS.map((step, i) => {
        const isActive = i <= currentIndex;
        const isCurrent = step.key === current;
        return (
          <div key={step.key} className="flex items-center gap-2">
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                isCurrent && "bg-amber-500/20 text-amber-700 dark:text-amber-400",
                isActive && !isCurrent && "text-muted-foreground",
                !isActive && "text-muted-foreground/60"
              )}
            >
              <step.Icon className="h-3.5 w-3.5" />
              {step.label}
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "h-px w-4",
                  i < currentIndex ? "bg-amber-500/50" : "bg-border"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
