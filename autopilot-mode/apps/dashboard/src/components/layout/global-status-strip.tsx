"use client";

import { useState } from "react";
import Link from "next/link";
import { Radio, Loader2, Wifi, WifiOff, Database, Copy, Check, CheckSquare } from "lucide-react";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { useDemoMode } from "@/providers/demo-mode-provider";
import { useAuth } from "@/providers/auth-provider";
import { usePendingApprovalsCount } from "@/hooks/use-pending-approvals-count";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Hostname of the Supabase project (e.g. abc123.supabase.co) for matching with Table Editor. */
function getSupabaseProjectHint(): string | null {
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.hostname;
  } catch {
    return null;
  }
}

/**
 * Minimal global status strip: Live / Reconnecting / Demo mode / API / Supabase project.
 * Visible at top of main content on every dashboard page.
 */
export function GlobalStatusStrip() {
  const { session, isRealtimeConnected, apiReachable } = useDashboardStatus();
  const { demoMode } = useDemoMode();
  const { session: authSession } = useAuth();
  const pendingCount = usePendingApprovalsCount(
    session?.id ?? null,
    authSession?.access_token ?? null
  );
  const projectHint = getSupabaseProjectHint();
  const [copied, setCopied] = useState<"id" | "make" | null>(null);

  const showRealtime = session != null;
  const showStrip = demoMode || showRealtime || apiReachable !== null || projectHint || session != null || pendingCount > 0;
  if (!showStrip) return null;

  const copySessionId = async () => {
    if (!session?.id) return;
    try {
      await navigator.clipboard.writeText(session.id);
      setCopied("id");
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // ignore
    }
  };

  const copyMakePayload = async () => {
    if (!session?.id) return;
    const payload = JSON.stringify(
      { session_id: session.id, message: "<map: Slack message text>", channel: "general", sender: "<map: Slack user>" },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(payload);
      setCopied("make");
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-border/80 bg-card/30 backdrop-blur-sm text-xs"
      role="status"
      aria-live="polite"
    >
      {pendingCount > 0 && (
        <Link
          href="/approvals"
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25 transition-colors"
          title="Pending approvals"
        >
          <CheckSquare className="h-3 w-3 shrink-0" aria-hidden />
          {pendingCount} pending
        </Link>
      )}
      {session != null && (
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-muted-foreground bg-muted/50" title="Session ID (for Make.com and workers)">
          <span className="truncate max-w-[8rem]">{session.id.slice(0, 8)}…</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-5 w-5 p-0 shrink-0"
            onClick={copySessionId}
            title="Copy full session ID"
          >
            {copied === "id" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-5 w-5 p-0 shrink-0"
            onClick={copyMakePayload}
            title="Copy Make.com payload"
          >
            {copied === "make" ? <Check className="h-3 w-3 text-emerald-600" /> : <span className="text-[10px] font-sans">Make</span>}
          </Button>
        </span>
      )}
      {demoMode && (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-medium">
          Demo mode
        </span>
      )}
      {showRealtime && (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium",
            isRealtimeConnected
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
          )}
        >
          {isRealtimeConnected ? (
          <>
            <Radio className="h-3 w-3 shrink-0" aria-hidden />
            Live
          </>
        ) : (
          <>
            <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden />
            Reconnecting
          </>
        )}
        </span>
      )}
      {apiReachable !== null && (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium",
            apiReachable
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              : "bg-destructive/15 text-destructive"
          )}
        >
          {apiReachable ? (
            <>
              <Wifi className="h-3 w-3 shrink-0" aria-hidden />
              API
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3 shrink-0" aria-hidden />
              API unreachable
            </>
          )}
        </span>
      )}
      {projectHint && (
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-muted-foreground bg-muted/50"
          title="Supabase project this dashboard uses. Open this exact project in supabase.com/dashboard to see autopilot_sessions."
        >
          <Database className="h-3 w-3 shrink-0" aria-hidden />
          {projectHint}
        </span>
      )}
    </div>
  );
}
