"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { NoSessionCard } from "@/components/no-session-card";
import { getSupabase } from "@/lib/supabase";
import { useOverviewData } from "@/hooks/use-overview-data";
import {
  TIME_RANGE_OPTIONS,
  type TimeRangeKey,
} from "@/lib/overview-types";
import {
  OverviewPageSkeleton,
} from "@/components/overview/overview-skeletons";
import { StatsCards } from "@/components/overview/stats-cards";
import { DevicePreview } from "@/components/overview/device-preview";
import { ActivityChart } from "@/components/overview/activity-chart";
import { BreakdownChart } from "@/components/overview/breakdown-chart";
import { ApprovalFunnel } from "@/components/overview/approval-funnel";
import { CorporateDepth } from "@/components/overview/corporate-depth";
import { FounderSection } from "@/components/overview/founder-section";
import { RecentActivity } from "@/components/overview/recent-activity";
import { HealthIndicators } from "@/components/overview/health-indicators";
import { QuickActions } from "@/components/overview/quick-actions";
import { CopyExport } from "@/components/overview/copy-export";
import { OverviewExtras } from "@/components/overview/overview-extras";
import { useDemoMode } from "@/providers/demo-mode-provider";
import { LayoutGrid, ChevronDown, ChevronUp } from "lucide-react";

const OVERVIEW_EXPANDED_KEY = "overview-expanded";

function formatLastActivity(lastEventAt: string | null): string {
  if (!lastEventAt) return "—";
  const d = new Date(lastEventAt);
  const diffMs = Date.now() - d.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return `${h}h ago`;
}

function formatUptime(createdAt: string, status: string): string {
  if (status !== "active") return status;
  const start = new Date(createdAt).getTime();
  const diff = Date.now() - start;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function OverviewPage() {
  const { user, session: authSession } = useAuth();
  const { demoMode } = useDemoMode();
  const data = useOverviewData();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    try {
      setExpanded(sessionStorage.getItem(OVERVIEW_EXPANDED_KEY) === "1");
    } catch {
      setExpanded(false);
    }
  }, []);

  const toggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    try {
      sessionStorage.setItem(OVERVIEW_EXPANDED_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onRefresh = () => data.refetch();
    window.addEventListener("overview-refresh", onRefresh);
    return () => window.removeEventListener("overview-refresh", onRefresh);
  }, [data.refetch]);

  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  useEffect(() => {
    try {
      setOnboardingDismissed(localStorage.getItem("autopilot-onboarding-dismissed") === "1");
    } catch {
      // ignore
    }
  }, []);
  const showOnboarding = !demoMode && !data.session && !onboardingDismissed;

  return (
    <div className="p-6 space-y-8">
      {demoMode && (
        <div
          className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 flex flex-wrap items-center gap-2"
          role="status"
        >
          <span className="font-medium">Demo mode</span>
          <span className="text-muted-foreground">
            Showing random seed data. Toggle off in the sidebar to use real session data.
          </span>
        </div>
      )}

      {showOnboarding && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold">Get started</h2>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                  <li>Start a session using <strong>Start new session</strong> below (or <code className="text-xs bg-muted px-1 rounded">POST /v1/sessions/start</code>).</li>
                  <li>Connect Slack in <Link href="/settings" className="text-primary underline">Settings</Link> so approved messages can be sent.</li>
                  <li>Run the worker and connect Make.com to watch a Slack channel — new messages will create drafts and show up in Approvals. See <Link href="/docs?doc=make-slack" className="text-primary underline">Make.com + Slack guide</Link> or <Link href="/docs?doc=workers" className="text-primary underline">How to run workers</Link>.</li>
                </ol>
                <p className="mt-2 text-sm text-muted-foreground">
                  First time? <Link href="/docs?doc=demo" className="text-primary font-medium underline">See Demo in 5 minutes</Link>.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  try {
                    localStorage.setItem("autopilot-onboarding-dismissed", "1");
                    setOnboardingDismissed(true);
                  } catch {
                    // ignore
                  }
                }}
              >
                Dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Page title + time range */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Mission control</h1>
        <select
          value={data.timeRange}
          onChange={(e) => data.setTimeRange(e.target.value as TimeRangeKey)}
          className="rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          aria-label="Time range"
        >
          {TIME_RANGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Session & health bar (compact) */}
      {data.session && (
        <section className="rounded-lg border border-border/80 bg-card/50 backdrop-blur-sm px-4 py-3" aria-label="Session and health">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Badge
              variant="secondary"
              title={`Session ID (full): ${data.session.id}. Copy to find this row in Supabase Table Editor.`}
              className="font-mono"
            >
              Session: {data.session.name ?? data.session.id.slice(0, 8)}
            </Badge>
            <span className="text-muted-foreground">
              Running for{" "}
              <span className="font-medium text-foreground">
                {data.session.status === "active" && data.session.created_at
                  ? formatUptime(data.session.created_at, data.session.status)
                  : data.session.status}
              </span>
            </span>
            <span className="text-muted-foreground">
              Last activity:{" "}
              <span className="font-medium text-foreground">
                {formatLastActivity(data.lastEventAt)}
              </span>
            </span>
            {data.lastSystemAlert && (
              <span className="rounded-md bg-amber-500/15 px-2 py-1 text-amber-700 dark:text-amber-400 text-xs">
                Alert: {data.lastSystemAlert.message}
              </span>
            )}
            <div className="ml-auto">
              <HealthIndicators
                isRealtimeConnected={data.isRealtimeConnected}
                apiReachable={data.apiReachable}
              />
            </div>
          </div>
        </section>
      )}

      {/* Actions: Quick actions + Copy/Export + Extras */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border/80 bg-card/50 backdrop-blur-sm px-4 py-3">
        <QuickActions
          sessionId={data.session?.id ?? null}
          sessionStatus={data.session?.status ?? null}
          pendingApprovals={data.pendingApprovals}
          hasRecentActivity={data.events.length > 0}
          accessToken={authSession?.access_token ?? null}
          demoMode={demoMode}
        />
        <CopyExport
          session={data.session}
          counts={data.counts}
          pendingApprovals={data.pendingApprovals}
          timeRange={data.timeRange}
          eventsCount={data.events.length}
          events={data.events}
        />
        <OverviewExtras
          pendingApprovals={data.pendingApprovals}
          approvalAnsweredInRange={
            (data.counts.approval_approved ?? 0) + (data.counts.approval_rejected ?? 0)
          }
        />
      </div>

      {data.loading ? (
        <OverviewPageSkeleton />
      ) : data.error ? (
        <div
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm"
          role="alert"
        >
          {data.error}
        </div>
      ) : !data.session ? (
        <NoSessionCard
          message="Create a session via the API to see the full mission-control dashboard here."
          showSupabaseHint={!getSupabase()}
          showApiUrlHint={!process.env["NEXT_PUBLIC_API_URL"]}
        />
      ) : (
        <>
          <section aria-labelledby="kpis-heading">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <h2 id="kpis-heading" className="font-display text-lg font-medium text-foreground">
                KPIs
              </h2>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={toggleExpanded}
                aria-expanded={expanded}
              >
                {expanded ? (
                  <>
                    <ChevronUp className="h-4 w-4" />
                    Collapse
                  </>
                ) : (
                  <>
                    <LayoutGrid className="h-4 w-4" />
                    Full mission control
                  </>
                )}
              </Button>
            </div>
            <StatsCards
              counts={data.counts}
              pendingApprovals={data.pendingApprovals}
              sessionStatus={data.session.status}
              sessionCreatedAt={data.session.created_at}
              primaryOnly={false}
            />
          </section>

          {expanded && (
            <>
              <section aria-labelledby="device-heading">
                <h2 id="device-heading" className="font-display text-lg font-medium text-foreground mb-4">
                  Device
                </h2>
                <DevicePreview
                  counts={data.counts}
                  pendingApprovals={data.pendingApprovals}
                />
              </section>

              <section aria-labelledby="charts-heading">
                <h2 id="charts-heading" className="font-display text-lg font-medium text-foreground mb-4">
                  Charts
                </h2>
                <div className="grid gap-4 lg:grid-cols-2">
                  <ActivityChart timeBuckets={data.timeBuckets} />
                  <BreakdownChart categoryCounts={data.categoryCounts} />
                </div>
                <div className="grid gap-4 lg:grid-cols-2 mt-4">
                  <ApprovalFunnel funnel={data.approvalFunnel} />
                  <CorporateDepth
                    channelCounts={data.channelCounts}
                    counts={data.counts}
                  />
                </div>
              </section>

              <section aria-labelledby="founder-heading">
                <h2 id="founder-heading" className="font-display text-lg font-medium text-foreground mb-4">
                  Founder
                </h2>
                <FounderSection projects={data.projects} events={data.events} />
              </section>
            </>
          )}

          {/* Primary view: one main chart + recent activity (always visible when session exists) */}
          <section aria-labelledby="activity-heading">
            <h2 id="activity-heading" className="font-display text-lg font-medium text-foreground mb-4">
              Activity
            </h2>
            {!expanded && (
              <div className="mb-6">
                <ActivityChart timeBuckets={data.timeBuckets} />
              </div>
            )}
            <RecentActivity events={data.events} isLive={data.isRealtimeConnected} />
          </section>
        </>
      )}
    </div>
  );
}
