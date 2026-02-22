"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Send } from "lucide-react";
import type { CorporateActivityRow } from "@autopilot-mode/database";
import { cn } from "@/lib/utils";

interface ActivityCardProps {
  activity: CorporateActivityRow;
  animate?: boolean;
}

function getPayload(activity: CorporateActivityRow): Record<string, unknown> {
  if (
    activity.payload &&
    typeof activity.payload === "object" &&
    !Array.isArray(activity.payload)
  ) {
    return activity.payload as Record<string, unknown>;
  }
  return {};
}

export function ActivityCard({ activity, animate = true }: ActivityCardProps) {
  const p = getPayload(activity);
  const isSent = activity.activity_type === "message_sent";
  const channel = typeof p["channel"] === "string" ? p["channel"] : null;
  const text =
    typeof p["text"] === "string"
      ? p["text"]
      : typeof p["draft"] === "string"
        ? p["draft"]
        : null;
  const preview = text ? text.slice(0, 120) + (text.length > 120 ? "…" : "") : null;
  const sender = typeof p["sender"] === "string" ? p["sender"] : null;
  const confidence =
    typeof p["confidence_score"] === "number" ? p["confidence_score"] : null;

  return (
    <Card
      className={cn(
        "overflow-hidden border-border/80 bg-card/80 shadow-sm transition-all duration-200 hover:border-cyan-500/20",
        animate && "animate-slide-in"
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div
            className={
              isSent
                ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
            }
          >
            {isSent ? (
              <Send className="h-4 w-4" />
            ) : (
              <MessageSquare className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-xs font-medium">
                {isSent ? "Message sent" : "Message draft"}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                {new Date(activity.created_at).toLocaleTimeString()}
              </span>
            </div>
            {channel && (
              <p className="mt-1 text-sm font-medium text-foreground">
                #{channel}
                {sender && (
                  <span className="ml-2 text-muted-foreground">from {sender}</span>
                )}
              </p>
            )}
            {preview && (
              <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                {preview}
              </p>
            )}
            {confidence !== null && !isSent && (
              <p className="mt-1 text-xs text-muted-foreground">
                Confidence: {Math.round(confidence * 100)}%
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
