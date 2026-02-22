"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useTheme } from "@/providers/theme-provider";
import { getSupabase } from "@/lib/supabase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { InContextHelp } from "@/components/layout/in-context-help";
import { DOCS } from "@/lib/docs-urls";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { Sun, Moon, Monitor, Zap, ExternalLink, Users, UserPlus, Trash2 } from "lucide-react";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

type SlackSettings = { configured: boolean; workspace_id?: string; display_name?: string };

type SessionRow = {
  id: string;
  name: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type SessionMember = {
  id: string;
  user_id: string;
  role: string;
  invited_by: string;
  created_at: string;
};

export default function SettingsPage() {
  const { user, session, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { session: dashboardSession } = useDashboardStatus();
  const accessToken = session?.access_token ?? null;
  const currentSessionId = dashboardSession?.id ?? null;

  const [slack, setSlack] = useState<SlackSettings | null>(null);
  const [slackLoading, setSlackLoading] = useState(true);
  const [slackError, setSlackError] = useState<string | null>(null);

  const [botToken, setBotToken] = useState("");
  const [slackDisplayName, setSlackDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [sessionRow, setSessionRow] = useState<SessionRow | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  const [members, setMembers] = useState<SessionMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"viewer" | "approver">("viewer");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!currentSessionId || !accessToken || !API_URL) {
      setMembers([]);
      return;
    }
    setMembersLoading(true);
    setMembersError(null);
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/sessions/${currentSessionId}/members`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      const data = (await res.json()) as { members: SessionMember[] };
      setMembers(data.members ?? []);
    } catch (e) {
      setMembersError(e instanceof Error ? e.message : "Failed to load members");
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [currentSessionId, accessToken]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const [usage, setUsage] = useState<{ approvals_count: number; founder_generates_count: number; sessions_created_count: number; month_key: string } | null>(null);
  const fetchUsage = useCallback(async () => {
    if (!accessToken || !API_URL) return;
    try {
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/v1/usage`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsage(data);
      }
    } catch {
      setUsage(null);
    }
  }, [accessToken]);
  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const fetchSlack = useCallback(async () => {
    if (!accessToken || !API_URL) return;
    setSlackLoading(true);
    setSlackError(null);
    try {
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/v1/settings/slack`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      const data = (await res.json()) as SlackSettings;
      setSlack(data);
      setSlackDisplayName(data.display_name ?? "");
    } catch (e) {
      setSlackError(e instanceof Error ? e.message : "Failed to load Slack settings");
      setSlack(null);
    } finally {
      setSlackLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    fetchSlack();
  }, [fetchSlack]);

  useEffect(() => {
    if (!user) {
      setSessionLoading(false);
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setSessionLoading(false);
      return;
    }
    supabase
      .from("autopilot_sessions")
      .select("id, name, status, created_at, updated_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error: err }) => {
        setSessionLoading(false);
        if (err) return;
        setSessionRow(data as SessionRow | null);
      });
  }, [user]);

  async function handleSaveSlack(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !API_URL) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      const body: { workspace_id: string; bot_token?: string; display_name?: string } = {
        workspace_id: "test",
      };
      if (botToken.trim()) body.bot_token = botToken.trim();
      body.display_name = slackDisplayName.trim() || undefined;
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/v1/settings/slack`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setSaveSuccess(true);
      setBotToken("");
      fetchSlack();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  const plan = process.env["NEXT_PUBLIC_PLAN"] ?? "free";
  const stripePricingLink = process.env["NEXT_PUBLIC_STRIPE_PRICING_LINK"] ?? "";

  return (
    <PageShell
      title="Settings"
      description="Control center — session, integrations, and environment."
    >
      <section aria-labelledby="settings-plans-heading">
        <SectionHeading id="settings-plans-heading">Plans &amp; usage</SectionHeading>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              Current plan
            </CardTitle>
            <CardDescription>
              Usage limits and upgrade path. Configure NEXT_PUBLIC_PLAN and NEXT_PUBLIC_STRIPE_PRICING_LINK for production.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={plan === "pro" ? "default" : "secondary"}>
                {plan === "pro" ? "Pro" : "Free"}
              </Badge>
              {plan === "free" && (
                <span className="text-sm text-muted-foreground">
                  Sessions and AI actions are limited on Free. Upgrade for more.
                </span>
              )}
            </div>
            {usage && (
              <div className="text-sm text-muted-foreground space-y-1 rounded border border-border/80 p-3 bg-muted/30">
                <p className="font-medium text-foreground">Usage this month ({usage.month_key})</p>
                <p>Approvals: {usage.approvals_count} · Founder generates: {usage.founder_generates_count} · Sessions created: {usage.sessions_created_count}</p>
              </div>
            )}
            <div className="text-sm text-muted-foreground space-y-1">
              <p>Free: limited sessions/month, limited Founder generates. Pro: higher limits and deploy.</p>
              {stripePricingLink && (
                <Button asChild variant="default" size="sm" className="mt-2 gap-2">
                  <a href={stripePricingLink} target="_blank" rel="noopener noreferrer">
                    Upgrade to Pro <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              )}
              {!stripePricingLink && plan === "free" && (
                <p className="text-xs mt-2">Set NEXT_PUBLIC_STRIPE_PRICING_LINK to show upgrade CTA.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="settings-appearance-heading">
        <SectionHeading id="settings-appearance-heading">Appearance</SectionHeading>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display">Theme</CardTitle>
            <CardDescription>
              Choose light, dark, or follow your device (system) setting.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              variant={theme === "light" ? "secondary" : "outline"}
              size="sm"
              className="gap-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              onClick={() => setTheme("light")}
            >
              <Sun className="h-4 w-4" />
              Light
            </Button>
            <Button
              variant={theme === "dark" ? "secondary" : "outline"}
              size="sm"
              className="gap-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              onClick={() => setTheme("dark")}
            >
              <Moon className="h-4 w-4" />
              Dark
            </Button>
            <Button
              variant={theme === "system" ? "secondary" : "outline"}
              size="sm"
              className="gap-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              onClick={() => setTheme("system")}
            >
              <Monitor className="h-4 w-4" />
              Device
            </Button>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="settings-session-heading">
        <SectionHeading id="settings-session-heading">Session</SectionHeading>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display">Current session</CardTitle>
            <CardDescription>
              Start a session via the API or Supabase to see activity in Live and Approvals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sessionLoading ? (
              <p className="text-muted-foreground text-sm">Loading…</p>
            ) : sessionRow ? (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-muted-foreground">Status:</span>
                <Badge
                  variant={
                    sessionRow.status === "active"
                      ? "success"
                      : sessionRow.status === "ended"
                        ? "secondary"
                        : "warning"
                  }
                >
                  {sessionRow.status}
                </Badge>
                <span className="text-muted-foreground">Name:</span>
                <span className="font-medium">{sessionRow.name ?? "Default"}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  Last active: {new Date(sessionRow.updated_at).toLocaleString()}
                </span>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No session yet. Create one via the API to use Live and Approvals.</p>
            )}
          </CardContent>
        </Card>
      </section>

      {currentSessionId && (
        <section aria-labelledby="settings-team-heading">
          <SectionHeading id="settings-team-heading">Team (current session)</SectionHeading>
          <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
            <CardHeader>
              <CardTitle className="text-base font-display flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Session members
              </CardTitle>
              <CardDescription>
                Invite teammates to the selected session by email. They must have signed up first. Only the session owner can invite or remove.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {membersLoading ? (
                <p className="text-muted-foreground text-sm">Loading members…</p>
              ) : membersError ? (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm" role="alert">
                  {membersError}
                </div>
              ) : (
                <>
                  {members.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No other members yet. Invite someone below.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {members.map((m) => (
                        <li
                          key={m.id}
                          className="flex flex-wrap items-center gap-2 rounded border border-border/80 px-3 py-2 bg-muted/30"
                        >
                          <span className="font-mono text-xs text-muted-foreground" title={m.user_id}>
                            {m.user_id.slice(0, 8)}…
                          </span>
                          <Badge variant="secondary">{m.role}</Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="ml-auto h-8 w-8 p-0 text-destructive hover:text-destructive"
                            aria-label={`Remove member ${m.user_id}`}
                            onClick={async () => {
                              if (!accessToken || !API_URL) return;
                              setRemovingUserId(m.user_id);
                              try {
                                const res = await fetch(
                                  `${API_URL.replace(/\/$/, "")}/v1/sessions/${currentSessionId}/members/${m.user_id}`,
                                  { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }
                                );
                                if (!res.ok) {
                                  const data = (await res.json().catch(() => ({}))) as { error?: string };
                                  throw new Error(data.error ?? res.statusText);
                                }
                                fetchMembers();
                              } finally {
                                setRemovingUserId(null);
                              }
                            }}
                            disabled={removingUserId === m.user_id}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!accessToken || !API_URL || !inviteEmail.trim()) return;
                      setInviteLoading(true);
                      setInviteError(null);
                      setInviteSuccess(false);
                      try {
                        const res = await fetch(
                          `${API_URL.replace(/\/$/, "")}/v1/sessions/${currentSessionId}/members`,
                          {
                            method: "POST",
                            headers: {
                              Authorization: `Bearer ${accessToken}`,
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
                          }
                        );
                        const data = (await res.json().catch(() => ({}))) as { error?: string };
                        if (!res.ok) throw new Error(data.error ?? res.statusText);
                        setInviteSuccess(true);
                        setInviteEmail("");
                        fetchMembers();
                        setTimeout(() => setInviteSuccess(false), 3000);
                      } catch (err) {
                        setInviteError(err instanceof Error ? err.message : "Invite failed");
                      } finally {
                        setInviteLoading(false);
                      }
                    }}
                  >
                    <div className="flex flex-col gap-1">
                      <label htmlFor="invite-email" className="text-sm font-medium">
                        Email
                      </label>
                      <Input
                        id="invite-email"
                        type="email"
                        placeholder="teammate@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        disabled={inviteLoading}
                        className="w-48"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="invite-role" className="text-sm font-medium">
                        Role
                      </label>
                      <select
                        id="invite-role"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as "viewer" | "approver")}
                        disabled={inviteLoading}
                        className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
                      >
                        <option value="viewer">Viewer</option>
                        <option value="approver">Approver</option>
                      </select>
                    </div>
                    <Button type="submit" size="sm" className="gap-2" disabled={inviteLoading || !inviteEmail.trim()}>
                      <UserPlus className="h-3 w-3" />
                      {inviteLoading ? "Inviting…" : "Invite"}
                    </Button>
                  </form>
                  {inviteError && (
                    <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm" role="alert">
                      {inviteError}
                    </div>
                  )}
                  {inviteSuccess && (
                    <p className="text-sm text-emerald-600 dark:text-emerald-400">Invite sent. They can now access this session.</p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      <section aria-labelledby="settings-integrations-heading">
        <SectionHeading id="settings-integrations-heading">Integrations</SectionHeading>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display">Worker &amp; pipeline</CardTitle>
            <CardDescription>
              Approvals appear when the worker runs (e.g. Slack draft). Run the worker locally or deploy to Cloudflare; connect Make.com to trigger it when new Slack messages arrive. See <strong>docs/HOW_TO_RUN_WORKERS.md</strong> and <strong>docs/MAKE_AND_SLACK_INTEGRATION.md</strong> in the repo.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-xs text-muted-foreground">No &quot;last run&quot; indicator in-app yet; check worker logs or Supabase for new approval rows.</p>
          </CardContent>
        </Card>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20 mt-4">
          <CardHeader>
            <CardTitle className="text-base font-display">Slack</CardTitle>
            <CardDescription>
              Connect Slack. Status reflects current configuration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <InContextHelp
              title="How do I connect Slack?"
              docLink={DOCS.makeAndSlack}
              docLabel="Make.com + Slack guide"
            >
              <p>Use &quot;Connect with Slack&quot; (OAuth) or create an app at api.slack.com/apps and paste the Bot Token below. For drafts to appear in Approvals, run the worker or connect Make.com to watch a channel.</p>
            </InContextHelp>
            {API_URL && session?.access_token && (
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Button
                  variant="default"
                  size="sm"
                  asChild
                >
                  <a
                    href={`${API_URL.replace(/\/$/, "")}/v1/slack/oauth/start?token=${encodeURIComponent(session.access_token)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Connect with Slack (OAuth)
                  </a>
                </Button>
                <span className="text-xs text-muted-foreground">Or paste a Bot Token below.</span>
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-medium text-sm">Bot token (manual)</span>
                {!slackLoading && !slackError && (
                  slack?.configured ? (
                    <Badge variant="success">Connected</Badge>
                  ) : (
                    <Badge variant="outline">Not configured</Badge>
                  )
                )}
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Store a Bot Token for the test workspace. Used when you approve sending a message so the API can post via Slack.
              </p>
              {slackLoading ? (
                <p className="text-muted-foreground text-sm">Loading…</p>
              ) : slackError ? (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm" role="alert">
                  {slackError}
                </div>
              ) : (
                <form onSubmit={handleSaveSlack} className="space-y-4 max-w-md">
                  <div>
                    <label htmlFor="slack-display-name" className="text-sm font-medium block mb-1">
                      Post to Slack as (display name)
                    </label>
                    <Input
                      id="slack-display-name"
                      type="text"
                      placeholder="e.g. Your Name"
                      value={slackDisplayName}
                      onChange={(e) => setSlackDisplayName(e.target.value)}
                      disabled={saving}
                      className="text-sm"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      When you approve a message, it will appear from this name instead of the bot name. Leave empty to use the app&apos;s default name.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="slack-token" className="text-sm font-medium block mb-1">
                      Bot token (xoxb-…)
                    </label>
                    <Input
                      id="slack-token"
                      type="password"
                      placeholder="xoxb-…"
                      value={botToken}
                      onChange={(e) => setBotToken(e.target.value)}
                      disabled={saving}
                      className="font-mono text-sm"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Create an app in your Slack workspace and add a Bot Token with chat:write.
                  </p>
                  {saveError && (
                    <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm" role="alert">
                      {saveError}
                    </div>
                  )}
                  {saveSuccess && (
                    <div className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
                      Saved.
                    </div>
                  )}
                  <Button
                    type="submit"
                    disabled={saving || (!slack?.configured && !botToken.trim())}
                  >
                    {saving ? "Saving…" : slack?.configured ? "Save" : "Save Slack token"}
                  </Button>
                </form>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="settings-api-heading">
        <SectionHeading id="settings-api-heading">API / Environment</SectionHeading>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display">Environment</CardTitle>
            <CardDescription>
              Dashboard uses NEXT_PUBLIC_API_URL to talk to the autopilot API. Configure in .env.local.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">API URL:</span>
              {API_URL ? (
                <Badge variant="secondary" className="font-mono text-xs">
                  Configured
                </Badge>
              ) : (
                <Badge variant="outline">Not set</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="settings-danger-heading">
        <SectionHeading id="settings-danger-heading">Danger zone</SectionHeading>
        <Card className="border-border/80 border-destructive/20 bg-card/80 backdrop-blur-sm overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base text-destructive font-display">Sign out</CardTitle>
            <CardDescription>
              Sign out of the dashboard. You can sign back in with the same account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => signOut()} className="focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              Sign out
            </Button>
          </CardContent>
        </Card>
      </section>
    </PageShell>
  );
}
