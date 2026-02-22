"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { EventStreamRow } from "@autopilot-mode/database";
import { getEventMeta, getPayloadSummary } from "./event-metadata";
import { cn } from "@/lib/utils";

interface EventCardProps {
  event: EventStreamRow;
  /** When true, card animates in (e.g. slide-in). */
  animate?: boolean;
}

export function EventCard({ event, animate = true }: EventCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const meta = getEventMeta(event);
  const summary = getPayloadSummary(event);
  const hasPayload =
    event.payload &&
    typeof event.payload === "object" &&
    Object.keys(event.payload as Record<string, unknown>).length > 0;

  return (
    <Card
      className={cn(
        "overflow-hidden border-border/80 bg-card/80 shadow-sm transition-all duration-200 hover:border-primary/20",
        animate && "animate-slide-in"
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
              meta.agentId === "corporate" && "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
              meta.agentId === "approval" && "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
              meta.agentId === "founder" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
              meta.agentId === "system" && "border-muted-foreground/30 bg-muted text-muted-foreground",
              meta.agentId === "session" && "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
            )}
          >
            <meta.Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-xs font-medium">
                {meta.agentLabel}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                {new Date(event.created_at).toLocaleTimeString()}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium leading-snug text-foreground">
              {meta.description}
            </p>
            {summary.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {summary.map(({ label, value }) => (
                  <span key={label}>
                    <span className="font-medium">{label}:</span> {value}
                  </span>
                ))}
              </div>
            )}
            {hasPayload && (
              <button
                type="button"
                onClick={() => setDetailsOpen((o) => !o)}
                className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {detailsOpen ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
                {detailsOpen ? "Hide" : "Show"} details
              </button>
            )}
            {detailsOpen && hasPayload && (
              <pre className="mt-2 max-h-40 overflow-auto rounded border bg-muted/50 p-2 text-xs text-muted-foreground">
                {JSON.stringify(event.payload, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
