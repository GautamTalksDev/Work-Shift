"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LiveIndicator } from "./live-indicator";
import { PipelineStrip } from "./pipeline-strip";
import { EventCard } from "./event-card";
import { EmptyState } from "@/components/layout/empty-state";
import { Radio } from "lucide-react";
import type { EventStreamRow } from "@autopilot-mode/database";

export interface LiveFeedProps {
  events: EventStreamRow[];
  isLive?: boolean;
  lastEventAt?: string | null;
  hasPendingApproval?: boolean;
}

export function LiveFeed({
  events,
  isLive = false,
  lastEventAt = null,
  hasPendingApproval = false,
}: LiveFeedProps) {
  const corporateOrApprovalEvents = events.filter(
    (e) =>
      e.event_type.startsWith("corporate.") || e.event_type.startsWith("approval.")
  );
  const showPipeline = corporateOrApprovalEvents.length > 0;

  if (events.length === 0) {
    return (
      <EmptyState
        title="No events yet"
        description="Events appear when workers or the API write to the event stream (e.g. after you approve a Slack message, or when the Founder pipeline runs). Run the worker and connect Make.com so posting in Slack creates drafts and events."
        hint="Run the worker (see HOW_TO_RUN_WORKERS.md) and post in the watched Slack channel to see events."
        icon={<Radio className="h-10 w-10 text-muted-foreground" />}
      />
    );
  }

  return (
    <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-display">Live feed</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              Agent activity. Newest at top; updates in real time.
            </p>
          </div>
          <LiveIndicator isLive={isLive} lastEventAt={lastEventAt ?? null} />
        </div>
        {showPipeline && (
          <PipelineStrip
            events={events}
            hasPendingApproval={hasPendingApproval}
            className="mt-3"
          />
        )}
      </CardHeader>
      <CardContent>
        <ul className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard event={event} animate />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
