"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Radio } from "lucide-react";
import type { EventStreamRow } from "@autopilot-mode/database";
import { getEventMeta, type AgentId } from "@/components/live/event-metadata";

const AGENT_FILTER_OPTIONS: { value: AgentId | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "corporate", label: "Corporate" },
  { value: "approval", label: "Approval" },
  { value: "founder", label: "Founder" },
  { value: "session", label: "Session" },
  { value: "system", label: "System" },
];

interface RecentActivityProps {
  events: EventStreamRow[];
  isLive?: boolean;
}

const ONE_HOUR_MS = 60 * 60 * 1000;
const NEW_EVENT_MS = 60 * 1000; // events in last 60s show as "new"

export function RecentActivity({ events, isLive }: RecentActivityProps) {
  const [filter, setFilter] = useState<AgentId | "all">("all");
  const filtered = useMemo(() => {
    if (filter === "all") return events.slice(0, 20);
    return events.filter((e) => getEventMeta(e).agentId === filter).slice(0, 20);
  }, [events, filter]);

  const lastHourEvents = useMemo(() => {
    const cutoff = Date.now() - ONE_HOUR_MS;
    return events.filter((e) => new Date(e.created_at).getTime() >= cutoff);
  }, [events]);

  return (
    <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            Recent activity
            {isLive && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 animate-pulse">
                <Radio className="h-3 w-3" />
                Live
              </span>
            )}
          </CardTitle>
          <Link href="/live">
            <Button variant="ghost" size="sm" className="h-8 gap-1">
              Open Live <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          {AGENT_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                filter === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-4">
        {lastHourEvents.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2">Last hour</p>
            <div className="flex flex-wrap gap-2">
              {lastHourEvents.slice(0, 12).map((e) => {
                const meta = getEventMeta(e);
                const t = new Date(e.created_at);
                return (
                  <span
                    key={e.id}
                    className="inline-flex items-center gap-1.5 rounded-md bg-muted/40 px-2 py-1 text-xs"
                    title={meta.description}
                  >
                    <meta.Icon className="h-3 w-3 shrink-0 text-muted-foreground" />
                    <span className="truncate max-w-[120px]">{meta.description.slice(0, 25)}…</span>
                    <span className="text-muted-foreground shrink-0">
                      {t.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
        <div>
          <p className="text-xs text-muted-foreground mb-2">Events</p>
          {filtered.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No events in this range. Start a session to see activity.
            </p>
          ) : (
            <ul className="space-y-2">
              {filtered.map((e) => {
                const meta = getEventMeta(e);
                return (
                  <li
                    key={e.id}
                    className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/10 px-3 py-2 text-sm"
                  >
                    <meta.Icon className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <span className="font-medium text-foreground">{meta.agentLabel}:</span>{" "}
                      <span className="text-muted-foreground">
                        {meta.description}
                      </span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-muted-foreground">
                          {new Date(e.created_at).toLocaleString()}
                        </p>
                        {Date.now() - new Date(e.created_at).getTime() < NEW_EVENT_MS && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            New
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
