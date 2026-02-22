"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { useDemoMode } from "@/providers/demo-mode-provider";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import type { EventStreamRow } from "@autopilot-mode/database";
import {
  type TimeRangeKey,
  getRangeStart,
  type OverviewSession,
  type EventCounts,
  type TimeBucket,
  type EventCategoryCount,
  type ChannelCount,
  type ApprovalFunnelData,
  type LaunchedProjectRow,
  type LastSystemAlert,
} from "@/lib/overview-types";
import { generateDemoOverviewData } from "@/lib/demo-data";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

type CorporateRow = { id: string; activity_type: string; payload: unknown; created_at: string };
type ApprovalRow = { id: string; session_id: string; status: string; created_at: string };
type DecisionRow = { approval_id: string; decided_at: string };

const EMPTY_COUNTS: EventCounts = {
  approval_requested: 0,
  approval_approved: 0,
  approval_rejected: 0,
  corporate_drafted: 0,
  corporate_sent: 0,
  founder_created: 0,
  founder_deployed: 0,
  session_started: 0,
  session_ended: 0,
  system_alert: 0,
};

function eventTypeToKey(eventType: string): keyof EventCounts | null {
  const map: Record<string, keyof EventCounts> = {
    "approval.requested": "approval_requested",
    "approval.approved": "approval_approved",
    "approval.rejected": "approval_rejected",
    "corporate.message.drafted": "corporate_drafted",
    "corporate.message.sent": "corporate_sent",
    "founder.project.created": "founder_created",
    "founder.project.deployed": "founder_deployed",
    "session.started": "session_started",
    "session.ended": "session_ended",
    "system.alert": "system_alert",
  };
  return map[eventType] ?? null;
}

function getCategory(eventType: string): string {
  if (eventType.startsWith("approval.")) return "Approval";
  if (eventType.startsWith("corporate.")) return "Corporate";
  if (eventType.startsWith("founder.")) return "Founder";
  if (eventType.startsWith("session.")) return "Session";
  return "System";
}

const CATEGORY_COLORS: Record<string, string> = {
  Corporate: "hsl(187, 85%, 43%)",
  Approval: "hsl(38, 92%, 50%)",
  Founder: "hsl(160, 84%, 39%)",
  Session: "hsl(215, 20%, 65%)",
  System: "hsl(0, 0%, 50%)",
};

function deriveCounts(events: EventStreamRow[]): EventCounts {
  const counts = { ...EMPTY_COUNTS };
  for (const e of events) {
    const key = eventTypeToKey(e.event_type);
    if (key) counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

function deriveTimeBuckets(events: EventStreamRow[], range: TimeRangeKey): TimeBucket[] {
  const rangeStart = getRangeStart(range);
  const isToday = range === "today";
  const bucketMap = new Map<string, { count: number; fullDate: Date }>();
  for (const e of events) {
    const d = new Date(e.created_at);
    if (d < rangeStart) continue;
    const label = isToday
      ? `${d.getHours().toString().padStart(2, "0")}:00`
      : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const key = isToday ? `h-${d.getHours()}` : `d-${d.toDateString()}`;
    const existing = bucketMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      bucketMap.set(key, {
        count: 1,
        fullDate: isToday ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()) : new Date(d.getFullYear(), d.getMonth(), d.getDate()),
      });
    }
  }
  const sorted = [...bucketMap.entries()].sort((a, b) => a[1].fullDate.getTime() - b[1].fullDate.getTime());
  return sorted.map(([key, { count, fullDate }]) => ({
    label: isToday ? `${fullDate.getHours().toString().padStart(2, "0")}:00` : fullDate.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    hour: isToday ? fullDate.getHours().toString() : undefined,
    date: isToday ? undefined : fullDate.toDateString(),
    count,
    fullDate,
  }));
}

function deriveCategoryCounts(events: EventStreamRow[]): EventCategoryCount[] {
  const map = new Map<string, number>();
  for (const e of events) {
    const cat = getCategory(e.event_type);
    map.set(cat, (map.get(cat) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, value]) => ({
    name,
    value,
    fill: CATEGORY_COLORS[name] ?? "hsl(0,0%,50%)",
  })).filter((c) => c.value > 0);
}

function deriveChannelCounts(events: EventStreamRow[], corporate: CorporateRow[]): ChannelCount[] {
  const map = new Map<string, number>();
  for (const e of events) {
    if (e.event_type !== "corporate.message.drafted" && e.event_type !== "corporate.message.sent") continue;
    const p = (e.payload as Record<string, unknown>) ?? {};
    const ch = typeof p["channel"] === "string" ? p["channel"] : "";
    if (ch) map.set(ch, (map.get(ch) ?? 0) + 1);
  }
  for (const a of corporate) {
    const p = (a.payload as Record<string, unknown>) ?? {};
    const ch = typeof p["channel"] === "string" ? p["channel"] : "";
    if (ch) map.set(ch, (map.get(ch) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([channel, count]) => ({ channel: channel.startsWith("#") ? channel : `#${channel}`, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
}

function deriveApprovalFunnel(
  approvals: ApprovalRow[],
  decisions: DecisionRow[],
  rangeStart: Date
): ApprovalFunnelData {
  let requested = 0;
  let approved = 0;
  let rejected = 0;
  let pending = 0;
  const decisionTimes: number[] = [];
  const approvalCreated = new Map(approvals.map((a) => [a.id, new Date(a.created_at).getTime()]));
  for (const a of approvals) {
    if (a.status === "pending") {
      pending++;
      requested++;
    } else {
      requested++;
      if (a.status === "approved") approved++;
      else rejected++;
      const dec = decisions.find((d) => d.approval_id === a.id);
      if (dec) {
        const created = approvalCreated.get(a.id);
        if (created) {
          const decided = new Date(dec.decided_at).getTime();
          if (decided >= rangeStart.getTime()) {
            decisionTimes.push((decided - created) / (60 * 1000));
          }
        }
      }
    }
  }
  const avgDecisionMinutes =
    decisionTimes.length > 0
      ? decisionTimes.reduce((s, t) => s + t, 0) / decisionTimes.length
      : null;
  return {
    requested,
    approved,
    rejected,
    pending,
    decidedInRange: decisionTimes.length,
    avgDecisionMinutes,
  };
}

function getLastSystemAlert(events: EventStreamRow[]): LastSystemAlert | null {
  const alert = events.find((e) => e.event_type === "system.alert");
  if (!alert) return null;
  const p = (alert.payload as Record<string, unknown>) ?? {};
  const message = typeof p["message"] === "string" ? p["message"] : "System alert.";
  return { message, created_at: alert.created_at };
}

export interface OverviewData {
  session: OverviewSession | null;
  loading: boolean;
  error: string | null;
  timeRange: TimeRangeKey;
  setTimeRange: (r: TimeRangeKey) => void;
  rangeStart: Date;
  events: EventStreamRow[];
  counts: EventCounts;
  timeBuckets: TimeBucket[];
  categoryCounts: EventCategoryCount[];
  channelCounts: ChannelCount[];
  pendingApprovals: number;
  approvalFunnel: ApprovalFunnelData;
  projects: LaunchedProjectRow[];
  lastSystemAlert: LastSystemAlert | null;
  lastEventAt: string | null;
  isRealtimeConnected: boolean;
  apiReachable: boolean | null;
  approvalsList: ApprovalRow[];
  decisions: DecisionRow[];
  corporateActivities: CorporateRow[];
  refetch: () => void;
}

export function useOverviewData(): OverviewData {
  const { user, session: authSession } = useAuth();
  const { demoMode } = useDemoMode();
  const { session: dashboardSession } = useDashboardStatus();
  const session: OverviewSession | null = dashboardSession
    ? {
        id: dashboardSession.id,
        name: dashboardSession.name,
        status: dashboardSession.status,
        created_at: dashboardSession.created_at,
        updated_at: dashboardSession.created_at,
      }
    : null;

  const [timeRange, setTimeRangeState] = useState<TimeRangeKey>(() => {
    if (typeof window === "undefined") return "today";
    const stored = localStorage.getItem("overview-time-range") as TimeRangeKey | null;
    return stored && ["today", "7d", "30d"].includes(stored) ? stored : "today";
  });
  const setTimeRange = useCallback((r: TimeRangeKey) => {
    setTimeRangeState(r);
    if (typeof window !== "undefined") localStorage.setItem("overview-time-range", r);
  }, []);
  const demoData = useMemo(
    () => (demoMode ? generateDemoOverviewData(timeRange) : null),
    [demoMode, timeRange]
  );

  const [events, setEvents] = useState<EventStreamRow[]>([]);
  const [corporateActivities, setCorporateActivities] = useState<CorporateRow[]>([]);
  const [projects, setProjects] = useState<LaunchedProjectRow[]>([]);
  const [approvalsList, setApprovalsList] = useState<ApprovalRow[]>([]);
  const [decisions, setDecisions] = useState<DecisionRow[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);

  const rangeStart = getRangeStart(timeRange);

  const load = useCallback(async () => {
    if (demoMode || !user) return;
    const s = session;
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      setApiReachable(null);
      return;
    }
    setError(null);
    if (!s) {
      setEvents([]);
      setCorporateActivities([]);
      setProjects([]);
      setApprovalsList([]);
      setDecisions([]);
      setPendingApprovals(0);
      setLoading(false);
      setApiReachable(API_URL ? null : null);
      return;
    }

    const [eventsRes, corpRes, projRes, approvalsQueueRes] = await Promise.all([
      supabase
        .from("events_stream")
        .select("id, session_id, event_type, payload, created_at")
        .eq("session_id", s.id)
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("corporate_activities")
        .select("id, activity_type, payload, created_at")
        .eq("session_id", s.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("launched_projects")
        .select("id, name, payload, created_at")
        .eq("session_id", s.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("approvals_queue")
        .select("id, session_id, status, created_at")
        .eq("session_id", s.id)
        .order("created_at", { ascending: false }),
    ]);

    const eventsData = (eventsRes.data ?? []) as EventStreamRow[];
    const corpData = (corpRes.data ?? []) as CorporateRow[];
    const projData = (projRes.data ?? []).map((p: { id: string; name: string; payload: unknown; created_at: string }) => ({
      id: p.id,
      name: p.name,
      created_at: p.created_at,
      payload: (typeof p.payload === "object" && p.payload && !Array.isArray(p.payload) ? p.payload : {}) as Record<string, unknown>,
    })) as LaunchedProjectRow[];
    const approvalsData = (approvalsQueueRes.data ?? []) as ApprovalRow[];

    setCorporateActivities(corpData);
    setProjects(projData);

    setEvents(eventsData);

    const pending = approvalsData.filter((a) => a.status === "pending").length;
    setPendingApprovals(pending);
    setApprovalsList(approvalsData);

    let decisionsData: DecisionRow[] = [];
    if (approvalsData.length > 0) {
      const { data: decData } = await supabase
        .from("approvals_decisions")
        .select("approval_id, decided_at")
        .in("approval_id", approvalsData.map((a) => a.id));
      decisionsData = (decData ?? []) as DecisionRow[];
    }
    setDecisions(decisionsData);

    if (API_URL && authSession?.access_token) {
      try {
        const res = await fetch(
          `${API_URL.replace(/\/$/, "")}/v1/approvals?session_id=${encodeURIComponent(s.id)}`,
          { headers: { Authorization: `Bearer ${authSession.access_token}` } }
        );
        if (res.ok) {
          const json = (await res.json()) as { approvals?: Array<{ status?: string }> };
          const pendingCount = json.approvals?.filter((a) => a.status === "pending").length ?? pending;
          setPendingApprovals(pendingCount);
        }
      } catch {
        // keep existing pending count
      }
    }

    setLoading(false);
  }, [demoMode, user, authSession?.access_token, session?.id]);

  useEffect(() => {
    if (!demoMode) load();
  }, [demoMode, load]);

  useEffect(() => {
    if (!API_URL) {
      setApiReachable(null);
      return;
    }
    let cancelled = false;
    fetch(`${API_URL.replace(/\/$/, "")}/health`, { method: "GET", cache: "no-store" })
      .then((r) => r.ok)
      .then((ok) => {
        if (!cancelled) setApiReachable(ok);
      })
      .catch(() => {
        if (!cancelled) setApiReachable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loading]);

  useEffect(() => {
    if (demoMode) return;
    let channel: RealtimeChannel | null = null;
    if (!session?.id || !user) return;
    const supabase = getSupabase();
    if (supabase) {
      channel = supabase
        .channel("overview_events_stream")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "events_stream",
            filter: `session_id=eq.${session.id}`,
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
    return () => {
      setIsRealtimeConnected(false);
      if (channel && getSupabase()) getSupabase()!.removeChannel(channel);
    };
  }, [session?.id, user]);

  const filteredEvents = events.filter((e) => new Date(e.created_at) >= rangeStart);
  const counts = deriveCounts(filteredEvents);
  const timeBuckets = deriveTimeBuckets(filteredEvents, timeRange);
  const categoryCounts = deriveCategoryCounts(filteredEvents);
  const channelCounts = deriveChannelCounts(filteredEvents, corporateActivities);
  const approvalFunnel = deriveApprovalFunnel(approvalsList, decisions, rangeStart);
  const lastSystemAlert = getLastSystemAlert(filteredEvents);
  const lastEventAt = events.length > 0 ? events[0]!.created_at : null;

  if (demoMode && demoData) {
    return {
      session: demoData.session,
      loading: false,
      error: null,
      timeRange,
      setTimeRange,
      rangeStart,
      events: demoData.events,
      counts: demoData.counts,
      timeBuckets: demoData.timeBuckets,
      categoryCounts: demoData.categoryCounts,
      channelCounts: demoData.channelCounts,
      pendingApprovals: demoData.pendingApprovals,
      approvalFunnel: demoData.approvalFunnel,
      projects: demoData.projects,
      lastSystemAlert: demoData.lastSystemAlert,
      lastEventAt: demoData.lastEventAt,
      isRealtimeConnected: true,
      apiReachable: true,
      approvalsList: demoData.approvalsList as ApprovalRow[],
      decisions: demoData.decisions,
      corporateActivities: demoData.corporateActivities as CorporateRow[],
      refetch: () => {},
    };
  }

  return {
    session,
    loading,
    error,
    timeRange,
    setTimeRange,
    rangeStart,
    events: filteredEvents,
    counts,
    timeBuckets,
    categoryCounts,
    channelCounts,
    pendingApprovals,
    approvalFunnel,
    projects,
    lastSystemAlert,
    lastEventAt,
    isRealtimeConnected,
    apiReachable,
    approvalsList,
    decisions,
    corporateActivities,
    refetch: load,
  };
}
