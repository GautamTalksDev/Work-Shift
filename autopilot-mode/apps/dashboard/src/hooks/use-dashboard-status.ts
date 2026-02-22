"use client";

import { useEffect, useState, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { useSessionSelection } from "@/providers/session-selection-provider";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

export type SessionInfo = {
  id: string;
  name: string | null;
  status: string;
  created_at: string;
} | null;

export type SessionListItem = {
  id: string;
  name: string | null;
  status: string;
  created_at: string;
};

/**
 * Lightweight hook for global status strip: session, sessions list, switcher, realtime, API.
 * Session is the selected one (or latest). Used across dashboard so one subscription serves the app.
 */
export function useDashboardStatus() {
  const { user } = useAuth();
  const { selectedSessionId, setSelectedSessionId } = useSessionSelection();
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);

  const loadSessions = useCallback(async () => {
    if (!user) return [];
    const supabase = getSupabase();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("autopilot_sessions")
      .select("id, name, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setSessions([]);
      return [];
    }
    const list = (data ?? []) as SessionListItem[];
    setSessions(list);
    return list;
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSessions([]);
      return;
    }
    loadSessions();
  }, [user, loadSessions]);

  useEffect(() => {
    const onSessionStarted = (e: Event) => {
      const detail = (e as CustomEvent<{ sessionId: string }>).detail;
      if (detail?.sessionId) {
        setSelectedSessionId(detail.sessionId);
        loadSessions();
      }
    };
    window.addEventListener("session-started", onSessionStarted);
    return () => window.removeEventListener("session-started", onSessionStarted);
  }, [loadSessions, setSelectedSessionId]);

  const currentSession: SessionInfo =
    sessions.length === 0
      ? null
      : selectedSessionId && sessions.some((s) => s.id === selectedSessionId)
        ? sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null
        : sessions[0] ?? null;

  useEffect(() => {
    if (!user || !currentSession?.id) {
      setIsRealtimeConnected(false);
      return;
    }
    let channel: RealtimeChannel | null = null;
    const supabase = getSupabase();
    if (!supabase) return;
    channel = supabase
      .channel("dashboard_status_events")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "events_stream",
          filter: `session_id=eq.${currentSession.id}`,
        },
        () => {}
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });
    return () => {
      setIsRealtimeConnected(false);
      if (channel) {
        const sb = getSupabase();
        if (sb) sb.removeChannel(channel);
      }
    };
  }, [user, currentSession?.id]);

  useEffect(() => {
    if (!API_URL) {
      setApiReachable(null);
      return;
    }
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch(`${API_URL.replace(/\/$/, "")}/health`, {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        if (!cancelled) setApiReachable(res.ok);
      } catch {
        if (!cancelled) setApiReachable(false);
      }
    };
    check();
    const t = setInterval(check, 60000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);

  return {
    session: currentSession,
    sessions,
    setSelectedSessionId,
    isRealtimeConnected,
    apiReachable,
  };
}
