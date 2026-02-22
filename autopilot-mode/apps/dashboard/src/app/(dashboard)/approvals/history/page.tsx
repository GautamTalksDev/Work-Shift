"use client";

import { useState, useCallback, useEffect } from "react";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/layout/empty-state";
import { NoSessionCard } from "@/components/no-session-card";
import { getApiErrorMessage } from "@/lib/api-error-message";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { History, ArrowLeft } from "lucide-react";
import Link from "next/link";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

type AuditEntry = {
  id: string;
  approval_id: string;
  decision: "approved" | "rejected";
  decided_by: string | null;
  decided_at: string;
  reason: string | null;
  action_type: string;
  session_id: string;
  approval_created_at: string;
};

function useAuditLog(
  sessionId: string | null,
  accessToken: string | null,
  filters: { from?: string; to?: string; action_type?: string }
) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(!!sessionId);
  const [error, setError] = useState<string | null>(null);

  const fetchLog = useCallback(async () => {
    if (!sessionId || !accessToken || !API_URL) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ session_id: sessionId, limit: "100" });
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);
      if (filters.action_type) params.set("action_type", filters.action_type);
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/audit-log?${params.toString()}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      const data = (await res.json()) as { entries: AuditEntry[] };
      setEntries(data.entries ?? []);
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to load audit log"));
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [sessionId, accessToken, filters.from, filters.to, filters.action_type]);

  useEffect(() => {
    fetchLog();
  }, [fetchLog]);

  return { entries, loading, error, refetch: fetchLog };
}

export default function ApprovalsHistoryPage() {
  const { session } = useAuth();
  const { session: sessionRow } = useDashboardStatus();
  const accessToken = session?.access_token ?? null;
  const [actionTypeFilter, setActionTypeFilter] = useState<string>("");
  const { entries, loading, error } = useAuditLog(
    sessionRow?.id ?? null,
    accessToken,
    { action_type: actionTypeFilter || undefined }
  );
  const sessionLoading = false;

  if (sessionLoading) {
    return (
      <PageShell title="Audit log" description="History of approval decisions.">
        <Card className="border-border/80 bg-card/80 overflow-hidden animate-pulse">
          <CardContent className="p-6">
            <div className="h-6 w-32 bg-muted rounded mb-4" />
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 rounded bg-muted/50" />
              ))}
            </div>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  if (!sessionRow) {
    return (
      <PageShell title="Audit log" description="History of approval decisions.">
        <NoSessionCard
          message="Start a session to see audit history."
          showSupabaseHint={!getSupabase()}
          showApiUrlHint={!API_URL}
        />
      </PageShell>
    );
  }

  const sessionLabel = sessionRow.name ?? sessionRow.id.slice(0, 8);

  return (
    <PageShell
      title="Audit log"
      description="History of who approved or rejected what and when."
      contextBar={
        <>
          <Link
            href="/approvals"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Approvals
          </Link>
          <span className="text-muted-foreground">·</span>
          <span className="text-foreground font-medium">History</span>
          <span className="text-muted-foreground">·</span>
          <span className="font-mono text-xs">Session {sessionLabel}</span>
        </>
      }
    >
      <section aria-labelledby="audit-log-heading">
        <SectionHeading id="audit-log-heading">Approval history</SectionHeading>
        <p className="text-sm text-muted-foreground mb-4">
          Log of approve/reject decisions. No message content or PII is stored.
        </p>
        {!API_URL && (
          <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 mb-4">
            Set NEXT_PUBLIC_API_URL in .env to load the audit log.
          </div>
        )}
        {error && (
          <div
            className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm mb-4"
            role="alert"
          >
            {error}
          </div>
        )}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Filter:</span>
          <Button
            variant={actionTypeFilter === "" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActionTypeFilter("")}
          >
            All
          </Button>
          <Button
            variant={actionTypeFilter === "slack.send_message" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActionTypeFilter("slack.send_message")}
          >
            Slack
          </Button>
        </div>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base font-display flex items-center gap-2">
              <History className="h-4 w-4" />
              Decisions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-8 flex justify-center">
                <div
                  className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin"
                  aria-hidden
                />
                <span className="sr-only">Loading…</span>
              </div>
            ) : entries.length === 0 ? (
              <EmptyState
                title="No audit entries yet"
                description="When you approve or reject items in Approvals, they will appear here."
                icon={<History className="h-10 w-10 text-muted-foreground" />}
                actions={
                  <Button variant="default" size="sm" asChild>
                    <Link href="/approvals">Go to Approvals</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="space-y-2" role="list">
                {entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border/80 px-4 py-3 text-sm bg-muted/20"
                  >
                    <Badge
                      variant={entry.decision === "approved" ? "default" : "destructive"}
                    >
                      {entry.decision}
                    </Badge>
                    <span className="text-muted-foreground">{entry.action_type}</span>
                    <time
                      dateTime={entry.decided_at}
                      className="text-muted-foreground font-mono text-xs"
                    >
                      {new Date(entry.decided_at).toLocaleString()}
                    </time>
                    {entry.reason && (
                      <span className="text-muted-foreground italic">— {entry.reason}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </PageShell>
  );
}
