"use client";

import { useEffect, useState, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/layout/empty-state";
import { InContextHelp } from "@/components/layout/in-context-help";
import { DOCS } from "@/lib/docs-urls";
import { NoSessionCard } from "@/components/no-session-card";
import { ActivityCard } from "@/components/corporate/activity-card";
import { LiveIndicator } from "@/components/live/live-indicator";
import { Briefcase } from "lucide-react";
import type { CorporateActivityRow } from "@autopilot-mode/database";

export default function CorporatePage() {
  const { user } = useAuth();
  const { session } = useDashboardStatus();
  const [activities, setActivities] = useState<CorporateActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const loadActivities = useCallback(async (sessionId: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: err } = await supabase
      .from("corporate_activities")
      .select("id, session_id, activity_type, payload, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (err) {
      setError(err.message);
      setActivities([]);
      return;
    }
    setActivities((data ?? []) as CorporateActivityRow[]);
  }, []);

  useEffect(() => {
    let channel: RealtimeChannel | null = null;

    (async () => {
      if (!user) return;
      setLoading(true);
      setError(null);
      const supabase = getSupabase();
      if (!supabase) {
        setLoading(false);
        return;
      }
      const s = session;
      setLoading(false);
      if (s) {
        await loadActivities(s.id);
        channel = supabase
          .channel("corporate_activities")
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "corporate_activities",
              filter: `session_id=eq.${s.id}`,
            },
            (payload) => {
              const row = payload.new as CorporateActivityRow;
              setActivities((prev) => [row, ...prev]);
            }
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") setIsRealtimeConnected(true);
          });
      }
    })();

    return () => {
      setIsRealtimeConnected(false);
      if (channel) {
        const supabase = getSupabase();
        if (supabase) supabase.removeChannel(channel);
      }
    };
  }, [user, session?.id, loadActivities]);

  if (loading) {
    return (
      <PageShell title="Corporate" description="Corporate agent activity and messages.">
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden animate-pulse">
          <CardHeader>
            <div className="h-5 w-40 bg-muted rounded" />
            <div className="h-4 w-56 bg-muted rounded mt-2" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-lg border border-border/80 bg-muted/30" />
              ))}
            </div>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell title="Corporate">
        <div
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm"
          role="alert"
        >
          {error}
        </div>
      </PageShell>
    );
  }

  if (!session) {
    return (
      <PageShell title="Corporate" description="Corporate agent activity and messages.">
        <NoSessionCard
          message="Corporate activities and messages will appear here when you have an active session."
          showSupabaseHint={!getSupabase()}
        />
      </PageShell>
    );
  }

  const lastActivityAt = activities[0]?.created_at ?? null;
  const sessionLabel = session.name ?? session.id.slice(0, 8);
  const contextBar = (
    <>
      <span className="text-foreground font-medium">Corporate</span>
      <span className="text-muted-foreground">·</span>
      <span className="font-mono text-xs">Session {sessionLabel}</span>
    </>
  );

  return (
    <PageShell
      title="Corporate"
      description="Corporate agent activity and messages."
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="font-mono text-xs">
            {sessionLabel}
          </Badge>
          <LiveIndicator
            isLive={isRealtimeConnected}
            lastEventAt={lastActivityAt}
          />
        </div>
      }
      contextBar={contextBar}
    >
      <section aria-labelledby="corporate-activity-heading">
        <SectionHeading id="corporate-activity-heading">Corporate agent activity</SectionHeading>
        {activities.length === 0 ? (
          <>
            <div className="mb-4">
              <InContextHelp
                title="Why is this empty?"
                docLink={DOCS.howToRunWorkers}
                docLabel="How to run workers"
              >
                <p>Corporate activities appear when the worker creates Slack drafts or when you approve a message. Connect Slack in Settings, run the worker, and optionally connect Make.com to watch a channel so new messages create drafts and activity here.</p>
              </InContextHelp>
            </div>
            <EmptyState
              title="No corporate activities yet"
              description="Connect Slack in Settings and run the worker (or use Make.com to watch a channel). Drafts and sent messages will show here."
              icon={<Briefcase className="h-10 w-10 text-muted-foreground" />}
            />
          </>
        ) : (
          <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
            <CardHeader>
              <CardTitle className="text-base font-display">Activity</CardTitle>
              <p className="text-sm text-muted-foreground">
                Drafts and sent messages for this session. Updates in real time.
              </p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {activities.map((activity) => (
                  <li key={activity.id}>
                    <ActivityCard activity={activity} animate />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </section>
    </PageShell>
  );
}
