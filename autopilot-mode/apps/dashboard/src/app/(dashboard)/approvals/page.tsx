"use client";

import { useEffect, useState, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/layout/empty-state";
import { InContextHelp } from "@/components/layout/in-context-help";
import { DOCS } from "@/lib/docs-urls";
import { NoSessionCard } from "@/components/no-session-card";
import { getApiErrorMessage } from "@/lib/api-error-message";
import { captureEvent } from "@/lib/analytics";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { CheckSquare } from "lucide-react";
import Link from "next/link";
import type { ApprovalQueueRow } from "@autopilot-mode/database";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  const sec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (sec < 10) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  return d.toLocaleDateString();
}

function useApprovals(sessionId: string | null, accessToken: string | null) {
  const [approvals, setApprovals] = useState<ApprovalQueueRow[]>([]);
  const [loading, setLoading] = useState(!!sessionId);
  const [error, setError] = useState<string | null>(null);
  const [initialLoadedAt, setInitialLoadedAt] = useState<number | null>(null);

  const fetchApprovals = useCallback(async () => {
    if (!sessionId || !accessToken || !API_URL) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/approvals?session_id=${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      const data = (await res.json()) as { approvals: ApprovalQueueRow[] };
      setApprovals(data.approvals ?? []);
      setInitialLoadedAt((prev) => prev ?? Date.now());
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to load approvals"));
      setApprovals([]);
    } finally {
      setLoading(false);
    }
  }, [sessionId, accessToken]);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  return {
    approvals,
    setApprovals,
    loading,
    error,
    setError,
    refetch: fetchApprovals,
    initialLoadedAt,
  };
}

export default function ApprovalsPage() {
  const { session } = useAuth();
  const { session: sessionRow } = useDashboardStatus();

  const accessToken = session?.access_token ?? null;
  const sessionId = sessionRow?.id ?? null;
  const sessionLoading = false;

  const {
    approvals,
    setApprovals,
    loading,
    error,
    setError,
    initialLoadedAt,
  } = useApprovals(sessionId, accessToken);

  const [actionId, setActionId] = useState<string | null>(null);
  const [executionFeedback, setExecutionFeedback] = useState<
    Record<string, "executing" | "sent" | "error">
  >({});

  // Realtime: subscribe to approvals_queue for this session
  useEffect(() => {
    if (!sessionId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel("approvals_queue")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "approvals_queue",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload: { eventType: string; new: Record<string, unknown> }) => {
          const row = payload.new as ApprovalQueueRow;
          if (payload.eventType === "INSERT") {
            setApprovals((prev) => [row, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            setApprovals((prev) =>
              prev.map((a) => (a.id === row.id ? row : a))
            );
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, setApprovals]);

  function getChannel(approval: ApprovalQueueRow): string | null {
    if (approval.action_type !== "slack.send_message") return null;
    const p = approval.action_payload;
    if (p && typeof p === "object" && "channel" in p && typeof (p as { channel?: string }).channel === "string") {
      return (p as { channel: string }).channel;
    }
    return null;
  }

  async function approve(id: string) {
    if (!accessToken || !API_URL) return;
    const prev = approvals.find((a) => a.id === id);
    if (!prev || prev.status !== "pending") return;
    setActionId(id);
    setExecutionFeedback((f) => ({ ...f, [id]: "executing" }));
    setApprovals((list) =>
      list.map((a) => (a.id === id ? { ...a, status: "approved" as const } : a))
    );
    const channel = getChannel(prev);
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/approvals/${id}/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      const data = (await res.json().catch(() => ({}))) as { execution_error?: string };
      if (data.execution_error) {
        setError(data.execution_error);
        setExecutionFeedback((f) => ({ ...f, [id]: "error" }));
      } else {
        setExecutionFeedback((f) => ({ ...f, [id]: "sent" }));
        captureEvent("approval_approved", { approval_id: id });
        try {
          if (localStorage.getItem("autopilot-activated") !== "1") {
            localStorage.setItem("autopilot-activated", "1");
            captureEvent("user_activated", { trigger: "approval" });
          }
        } catch {
          // ignore
        }
        setTimeout(() => setExecutionFeedback((f) => {
          const next = { ...f };
          delete next[id];
          return next;
        }), 4000);
      }
    } catch (e) {
      setApprovals((list) =>
        list.map((a) => (a.id === id ? prev : a))
      );
      setError(e instanceof Error ? e.message : "Approve failed");
      setExecutionFeedback((f) => ({ ...f, [id]: "error" }));
    } finally {
      setActionId(null);
    }
  }

  async function reject(id: string) {
    if (!accessToken || !API_URL) return;
    const prev = approvals.find((a) => a.id === id);
    if (!prev || prev.status !== "pending") return;
    setActionId(id);
    setApprovals((list) =>
      list.map((a) => (a.id === id ? { ...a, status: "rejected" as const } : a))
    );
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/approvals/${id}/reject`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      captureEvent("approval_rejected", { approval_id: id });
    } catch {
      setApprovals((list) =>
        list.map((a) => (a.id === id ? prev : a))
      );
    } finally {
      setActionId(null);
    }
  }

  if (sessionLoading) {
    return (
      <PageShell title="Approvals" description="Pending approvals for the current session.">
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden animate-pulse">
          <CardHeader>
            <div className="h-5 w-24 bg-muted rounded" />
            <div className="h-4 w-48 bg-muted rounded mt-2" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-lg border border-border/80 bg-muted/30" />
              ))}
            </div>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  if (!sessionRow) {
    return (
      <PageShell title="Approvals" description="Pending approvals for the current session.">
        <NoSessionCard
          message="Start a session to see approvals here."
          showSupabaseHint={!getSupabase()}
          showApiUrlHint={!API_URL}
        />
      </PageShell>
    );
  }

  const sessionLabel = sessionRow.name ?? sessionRow.id.slice(0, 8);
  const contextBar = (
    <>
      <span className="text-foreground font-medium">Approvals</span>
      <span className="text-muted-foreground">·</span>
      <span className="font-mono text-xs">Session {sessionLabel}</span>
    </>
  );

  return (
    <PageShell
      title="Approvals"
      description="Pending approvals for the current session."
      headerRight={
        <Badge variant="secondary" className="font-mono text-xs">
          {sessionLabel}
        </Badge>
      }
      contextBar={contextBar}
    >
      {error && (
        <div
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm"
          role="alert"
        >
          {error.toLowerCase().includes("invalid_auth") ? (
            <>
              <p className="font-medium">Slack token invalid or expired.</p>
              <p className="mt-1 text-muted-foreground">
                Re-save your Slack Bot Token in{" "}
                <Link href="/settings" className="underline hover:no-underline font-medium text-foreground">
                  Settings → Slack
                </Link>
                , then try approving again.
              </p>
            </>
          ) : error.toLowerCase().includes("not_in_channel") ? (
            <>
              <p className="font-medium">Bot is not in that channel.</p>
              <p className="mt-1 text-muted-foreground">
                In Slack, invite the app to the channel (e.g. <code className="rounded bg-muted px-1">/invite @YourBotName</code> in the channel), then try approving again.
              </p>
            </>
          ) : (
            error
          )}
        </div>
      )}

      {!API_URL && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Set NEXT_PUBLIC_API_URL in .env to load approvals.
        </div>
      )}

      <section aria-labelledby="approvals-inbox-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <SectionHeading id="approvals-inbox-heading">Pending approvals</SectionHeading>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/approvals/history" className="text-muted-foreground hover:text-foreground">
              View history
            </Link>
          </Button>
        </div>
        {approvals.length === 0 && !loading && (
          <div className="mb-4">
            <InContextHelp
              title="Why is this empty?"
              docLink={DOCS.makeAndSlack}
              docLabel="Make.com + Slack guide"
            >
              <p>No approvals yet. Connect Slack in Settings and run the worker (or connect Make.com to watch a channel) so drafts appear here. You approve or reject each item before anything is sent.</p>
            </InContextHelp>
          </div>
        )}
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display">Inbox</CardTitle>
            <p className="text-sm text-muted-foreground">
              Pending items. Approve or reject; updates in real time.
            </p>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" aria-hidden />
                <span className="sr-only">Loading…</span>
              </div>
            ) : approvals.length === 0 ? (
              <EmptyState
                title="No approvals"
                description="Items appear when the worker creates drafts (e.g. Slack replies). Run the Slack draft worker and connect Make.com to watch a channel; when someone posts, the worker creates a draft and a pending approval here."
                icon={<CheckSquare className="h-10 w-10 text-muted-foreground" />}
                actions={
                  <div className="flex flex-wrap gap-2 justify-center">
                    <Button variant="default" size="sm" asChild>
                      <Link href="/settings">Connect Slack in Settings</Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/docs?doc=make-slack">Make.com + Slack guide</Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/docs?doc=workers">How to run workers</Link>
                    </Button>
                  </div>
                }
              />
            ) : (
            <ul className="space-y-3">
              {approvals.map((approval) => {
                const isNew =
                  initialLoadedAt != null &&
                  new Date(approval.created_at).getTime() > initialLoadedAt - 5000;
                const feedback = executionFeedback[approval.id];
                const channel = getChannel(approval);
                return (
                  <li
                    key={approval.id}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border/80 px-4 py-3 transition-colors hover:bg-muted/30 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 min-h-[3rem] ${
                      isNew ? "bg-amber-500/5 border-amber-500/20" : "bg-muted/20"
                    }`}
                    role="listitem"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{approval.action_type}</span>
                        <Badge
                          variant={
                            approval.status === "approved"
                              ? "success"
                              : approval.status === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {approval.status}
                        </Badge>
                        {isNew && approval.status === "pending" && (
                          <Badge variant="warning" className="animate-slide-in">
                            New
                          </Badge>
                        )}
                        <span className="font-mono text-xs text-muted-foreground">
                          {formatRelativeTime(approval.created_at)}
                        </span>
                      </div>
                      {feedback === "executing" && (
                        <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">
                          Executing…
                        </p>
                      )}
                      {feedback === "sent" && channel && (
                        <p className="mt-1 text-sm text-emerald-600 dark:text-emerald-400">
                          Sent to #{channel}
                        </p>
                      )}
                      {feedback === "sent" && !channel && (
                        <p className="mt-1 text-sm text-emerald-600 dark:text-emerald-400">
                          Done.
                        </p>
                      )}
                      {feedback === "error" && (
                        <p className="mt-1 text-sm text-destructive">Execution failed.</p>
                      )}
                      {approval.action_payload &&
                        typeof approval.action_payload === "object" &&
                        Object.keys(approval.action_payload as object).length > 0 &&
                        !feedback && (
                          <pre className="mt-1 text-xs text-muted-foreground overflow-x-auto">
                            {JSON.stringify(approval.action_payload)}
                          </pre>
                        )}
                    </div>
                    {approval.status === "pending" && (
                      <div className="flex shrink-0 gap-2 min-h-[2.5rem]">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={actionId === approval.id}
                          onClick={() => approve(approval.id)}
                          aria-label={`Approve draft ${approval.action_type}`}
                          className="touch-manipulation min-h-[2.5rem] min-w-[5rem]"
                        >
                          {actionId === approval.id ? "…" : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={actionId === approval.id}
                          onClick={() => reject(approval.id)}
                          aria-label={`Reject draft ${approval.action_type}`}
                          className="touch-manipulation min-h-[2.5rem] min-w-[5rem]"
                        >
                          {actionId === approval.id ? "…" : "Reject"}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </PageShell>
  );
}
