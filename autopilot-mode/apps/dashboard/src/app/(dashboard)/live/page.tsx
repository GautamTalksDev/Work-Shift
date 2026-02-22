"use client";

import { useEffect, useState, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/layout/empty-state";
import { NoSessionCard } from "@/components/no-session-card";
import { LiveFeed } from "@/components/live/live-feed";
import { LiveIndicator } from "@/components/live/live-indicator";
import type { EventStreamRow } from "@autopilot-mode/database";

function LivePageSkeleton() {
  return (
    <PageShell title="Live" description="Real-time event stream for the current session.">
      <div className="rounded-lg border border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden animate-pulse">
        <div className="p-4 space-y-3">
          <div className="h-5 w-32 bg-muted rounded" />
          <div className="h-4 w-48 bg-muted rounded" />
        </div>
        <div className="p-4 pt-0 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg border border-border/80 bg-card/50 p-4 flex gap-3">
              <div className="h-9 w-9 rounded-lg bg-muted shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 bg-muted rounded" />
                <div className="h-4 w-full bg-muted rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

export default function LivePage() {
  const { user } = useAuth();
  const { session } = useDashboardStatus();
  const [events, setEvents] = useState<EventStreamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const loadEvents = useCallback(
    async (sessionId: string) => {
      const supabase = getSupabase();
      if (!supabase) return;
      const { data, error: err } = await supabase
        .from("events_stream")
        .select("id, session_id, event_type, payload, created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (err) {
        setError(err.message);
        setEvents([]);
        return;
      }
      setEvents((data ?? []) as EventStreamRow[]);
    },
    []
  );

  useEffect(() => {
    let channel: RealtimeChannel | null = null;

    (async () => {
      if (!user) return;
      setLoading(true);
      setError(null);
      if (!getSupabase()) {
        setLoading(false);
        return;
      }
      const s = session;
      setLoading(false);
      if (s) {
        await loadEvents(s.id);
        const supabase = getSupabase();
        if (supabase) {
          channel = supabase
            .channel("events_stream")
            .on(
              "postgres_changes",
              {
                event: "INSERT",
                schema: "public",
                table: "events_stream",
                filter: `session_id=eq.${s.id}`,
              },
              (payload) => {
                const row = payload.new as EventStreamRow;
                setEvents((prev) => [row, ...prev]);
              }
            )
            .subscribe((status) => {
              if (status === "SUBSCRIBED") setIsRealtimeConnected(true);
            });
        }
      }
    })();

    return () => {
      setIsRealtimeConnected(false);
      if (channel) {
        const supabase = getSupabase();
        if (supabase) supabase.removeChannel(channel);
      }
    };
  }, [user, session?.id, loadEvents]);

  if (loading) {
    return <LivePageSkeleton />;
  }

  if (error) {
    return (
      <PageShell title="Live">
        <div
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm"
          role="alert"
        >
          {error}
        </div>
      </PageShell>
    );
  }

  const sessionLabel = session?.name ?? session?.id?.slice(0, 8) ?? null;
  const contextBar = session
    ? (
        <>
          <span className="text-foreground font-medium">Live</span>
          <span className="text-muted-foreground">·</span>
          <span className="font-mono text-xs">Session {sessionLabel}</span>
        </>
      )
    : null;

  const headerRight = session ? (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary" className="font-mono text-xs">
        {sessionLabel}
      </Badge>
      <Badge
        variant={
          session.status === "active"
            ? "success"
            : session.status === "ended"
              ? "secondary"
              : "warning"
        }
      >
        {session.status}
      </Badge>
      <LiveIndicator
        isLive={isRealtimeConnected}
        lastEventAt={events[0]?.created_at ?? null}
      />
    </div>
  ) : null;

  return (
    <PageShell
      title="Live"
      description="Real-time event stream for the current session."
      headerRight={headerRight}
      contextBar={contextBar}
    >
      {!session ? (
        <NoSessionCard
          message="Start a session from the API or create one in Supabase to see live events here."
          showSupabaseHint={!getSupabase()}
        />
      ) : (
        <section aria-labelledby="live-feed-heading">
          <SectionHeading id="live-feed-heading">Live feed</SectionHeading>
          <LiveFeed
            events={events}
            isLive={isRealtimeConnected}
            lastEventAt={events[0]?.created_at ?? null}
          />
        </section>
      )}
    </PageShell>
  );
}
