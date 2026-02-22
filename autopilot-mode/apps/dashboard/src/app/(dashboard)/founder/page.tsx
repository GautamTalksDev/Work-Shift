"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/layout/empty-state";
import { NoSessionCard } from "@/components/no-session-card";
import { getApiErrorMessage } from "@/lib/api-error-message";
import { captureEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { FileDown, Copy, Check, ExternalLink, CreditCard, Rocket } from "lucide-react";
import Link from "next/link";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { DOCS } from "@/lib/docs-urls";

const GENERATING_STEPS = [
  "Founder agent: generating ideas…",
  "Picking best idea…",
  "Writing spec…",
];

export type FounderProjectPayload = {
  status?: string;
  social_metrics?: Record<string, unknown>;
  tagline?: string;
  problem?: string;
  audience?: string;
  features?: string[];
  pricing_tier?: string;
  launch_copy?: string;
};

export type FounderProject = {
  id: string;
  session_id: string;
  name: string;
  payload: FounderProjectPayload;
  created_at: string;
};

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

function useFounderProjects(sessionId: string | null, accessToken: string | null) {
  const [projects, setProjects] = useState<FounderProject[]>([]);
  const [loading, setLoading] = useState(!!sessionId);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    if (!sessionId || !accessToken || !API_URL) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/founder/projects?session_id=${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? res.statusText);
      }
      const data = (await res.json()) as { projects: FounderProject[] };
      setProjects(data.projects ?? []);
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to load projects"));
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [sessionId, accessToken]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Realtime: new projects appear without refetch
  useEffect(() => {
    if (!sessionId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel("launched_projects")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "launched_projects",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            session_id: string;
            name: string;
            payload: unknown;
            created_at: string;
          };
          setProjects((prev) => [
            {
              id: row.id,
              session_id: row.session_id,
              name: row.name,
              payload: (row.payload ?? {}) as FounderProjectPayload,
              created_at: row.created_at,
            },
            ...prev,
          ]);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  return { projects, setProjects, loading, error, refetch: fetchProjects };
}

function SpecDetail({ payload }: { payload: FounderProjectPayload }) {
  return (
    <div className="space-y-3 text-sm">
      {payload.tagline && (
        <div>
          <span className="font-medium text-muted-foreground">Tagline</span>
          <p className="mt-0.5">{payload.tagline}</p>
        </div>
      )}
      {payload.problem && (
        <div>
          <span className="font-medium text-muted-foreground">Problem</span>
          <p className="mt-0.5">{payload.problem}</p>
        </div>
      )}
      {payload.audience && (
        <div>
          <span className="font-medium text-muted-foreground">Audience</span>
          <p className="mt-0.5">{payload.audience}</p>
        </div>
      )}
      {payload.features && payload.features.length > 0 && (
        <div>
          <span className="font-medium text-muted-foreground">Features</span>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            {payload.features.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}
      {payload.pricing_tier && (
        <div>
          <span className="font-medium text-muted-foreground">Pricing</span>
          <p className="mt-0.5">{payload.pricing_tier}</p>
        </div>
      )}
      {payload.launch_copy && (
        <div>
          <span className="font-medium text-muted-foreground">Launch copy</span>
          <p className="mt-0.5 whitespace-pre-wrap">{payload.launch_copy}</p>
        </div>
      )}
    </div>
  );
}

export default function FounderPage() {
  const { session } = useAuth();
  const { session: sessionRow } = useDashboardStatus();
  const [category, setCategory] = useState("SaaS");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedProjectId, setCopiedProjectId] = useState<string | null>(null);
  const [stripeLoadingId, setStripeLoadingId] = useState<string | null>(null);
  const [stripeResult, setStripeResult] = useState<{ projectId: string; productId: string; priceId: string | null } | null>(null);
  const [deployLoadingId, setDeployLoadingId] = useState<string | null>(null);
  const [deployResult, setDeployResult] = useState<{ projectId: string; triggered: boolean } | null>(null);

  const accessToken = session?.access_token ?? null;
  const sessionId = sessionRow?.id ?? null;

  const { projects, setProjects, loading, error, refetch } = useFounderProjects(sessionId, accessToken);
  const [generatingStepIndex, setGeneratingStepIndex] = useState(0);
  const [lastAddedProjectId, setLastAddedProjectId] = useState<string | null>(null);
  const projectsBeforeGenerate = useRef<Set<string>>(new Set());

  // Cycle step message while generating
  useEffect(() => {
    if (!generating) return;
    const id = setInterval(() => {
      setGeneratingStepIndex((i) => (i + 1) % GENERATING_STEPS.length);
    }, 2200);
    return () => clearInterval(id);
  }, [generating]);

  async function handleGenerate() {
    if (!sessionId || !accessToken || !API_URL) return;
    setGenerating(true);
    setGenerateError(null);
    setGeneratingStepIndex(0);
    projectsBeforeGenerate.current = new Set(projects.map((p) => p.id));
    try {
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/v1/founder/generate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ session_id: sessionId, category: category.trim() || "SaaS" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      const r = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/founder/projects?session_id=${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const d = (await r.json()) as { projects: FounderProject[] };
      const nextProjects = d.projects ?? [];
      setProjects(nextProjects);
      const before = projectsBeforeGenerate.current;
      const newProject = nextProjects.find((p) => !before.has(p.id));
      if (newProject) {
        setLastAddedProjectId(newProject.id);
        captureEvent("founder_generated", { project_id: newProject.id });
        try {
          if (localStorage.getItem("autopilot-activated") !== "1") {
            localStorage.setItem("autopilot-activated", "1");
            captureEvent("user_activated", { trigger: "founder" });
          }
        } catch {
          // ignore
        }
        setTimeout(() => setLastAddedProjectId(null), 2000);
      }
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : getApiErrorMessage(e, "Generate failed");
      setGenerateError(msg);
    } finally {
      setGenerating(false);
    }
  }

  if (!sessionRow) {
    return (
      <PageShell title="Founder" description="Launched projects and founder tools.">
        <NoSessionCard
          message="Start a session to generate founder projects."
          showSupabaseHint={!getSupabase()}
          showApiUrlHint={!API_URL}
        />
      </PageShell>
    );
  }

  const sessionLabel = sessionRow.name ?? sessionRow.id.slice(0, 8);
  const contextBar = (
    <>
      <span className="text-foreground font-medium">Founder</span>
      <span className="text-muted-foreground">·</span>
      <span className="font-mono text-xs">Session {sessionLabel}</span>
    </>
  );

  return (
    <PageShell
      title="Founder"
      description="Launched projects and founder tools."
      headerRight={
        <Badge variant="secondary" className="font-mono text-xs">
          {sessionLabel}
        </Badge>
      }
      contextBar={contextBar}
    >
      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 mb-6">
        <strong>Deploy and Stripe product creation</strong> are coming. For now, use the CLI/spec flow: generate a spec, then use &quot;Copy landing command&quot; or &quot;Download spec&quot; and run the landing generator. See{" "}
        <Link href={DOCS.founderToLanding} className="font-medium underline">
          Founder → Landing {DOCS.founderToLanding.startsWith("http") ? <ExternalLink className="h-3 w-3 inline ml-0.5" /> : null}
        </Link>{" "}
        in Docs for the current flow.
      </div>
      <section aria-labelledby="founder-generate-heading">
        <SectionHeading id="founder-generate-heading">Generate project spec</SectionHeading>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
          <CardHeader>
            <CardTitle className="text-base font-display">Launch</CardTitle>
            <CardDescription>
              Generate 5 SaaS ideas, pick the best, and get a structured spec (name, tagline, problem,
              audience, features, pricing, launch copy). Stored as draft.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="founder-category" className="text-sm font-medium block mb-1">
                Category / theme
              </label>
              <Input
                id="founder-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. SaaS, dev tools, productivity"
                disabled={generating}
                className="w-64"
              />
            </div>
            <Button onClick={handleGenerate} disabled={generating}>
              {generating ? "Generating…" : "Generate"}
            </Button>
            {generating && (
              <p className="w-full text-sm text-amber-600 dark:text-amber-400 font-medium">
                {GENERATING_STEPS[generatingStepIndex]}
              </p>
            )}
            {generateError && (
              <div className="w-full rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm" role="alert">
                {generateError}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {error && (
        <div
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm"
          role="alert"
        >
          {error}
        </div>
      )}

      {!API_URL && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Set NEXT_PUBLIC_API_URL in .env to load projects.
        </div>
      )}

      <section aria-labelledby="founder-projects-heading">
        <SectionHeading id="founder-projects-heading">Projects</SectionHeading>
        {loading ? (
          <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden animate-pulse">
            <CardContent className="py-8">
              <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" aria-hidden />
              <span className="sr-only">Loading projects…</span>
            </CardContent>
          </Card>
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Click Generate above to create your first project. The AI will suggest ideas, pick one, and save a structured spec (tagline, problem, audience, features, pricing). Then use Copy landing command or Download spec to turn it into a landing page."
          />
        ) : (
        <div className="space-y-3">
          {projects.map((project) => {
            const payload = project.payload ?? {};
            const isExpanded = expandedId === project.id;
            const isNewlyAdded = project.id === lastAddedProjectId;
            return (
              <Card
                key={project.id}
                className={cn(
                  "border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20",
                  isNewlyAdded && "animate-slide-in border-emerald-500/30"
                )}
              >
                <CardHeader
                  className="cursor-pointer select-none"
                  onClick={() => setExpandedId(isExpanded ? null : project.id)}
                >
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{project.name}</CardTitle>
                    {payload.status && (
                      <Badge variant="outline">{String(payload.status)}</Badge>
                    )}
                  </div>
                  {payload.tagline && (
                    <CardDescription>{payload.tagline}</CardDescription>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(project.created_at).toLocaleString()}
                  </p>
                </CardHeader>
                {isExpanded && (
                  <CardContent className="pt-0 border-t space-y-4">
                    <SpecDetail payload={payload} />
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border/80">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={async () => {
                          const cmd = `API_URL=${API_URL || "http://localhost:4000"} ACCESS_TOKEN=<your-jwt> pnpm --filter @autopilot-mode/landing-generator gen:landing --projectId=${project.id}`;
                          try {
                            await navigator.clipboard.writeText(cmd);
                            setCopiedProjectId(project.id);
                            setTimeout(() => setCopiedProjectId(null), 2000);
                          } catch {
                            // ignore
                          }
                        }}
                      >
                        {copiedProjectId === project.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedProjectId === project.id ? "Copied" : "Copy landing command"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={async () => {
                          if (!accessToken || !API_URL) return;
                          try {
                            const res = await fetch(
                              `${API_URL.replace(/\/$/, "")}/v1/founder/projects/${project.id}`,
                              { headers: { Authorization: `Bearer ${accessToken}` } }
                            );
                            if (!res.ok) throw new Error("Failed to fetch");
                            const data = (await res.json()) as FounderProject;
                            const blob = new Blob([JSON.stringify({ name: data.name, payload: data.payload }, null, 2)], {
                              type: "application/json",
                            });
                            const a = document.createElement("a");
                            a.href = URL.createObjectURL(blob);
                            a.download = `spec-${project.id}.json`;
                            a.click();
                            URL.revokeObjectURL(a.href);
                          } catch {
                            // ignore
                          }
                        }}
                        disabled={!accessToken || !API_URL}
                      >
                        <FileDown className="h-3 w-3" />
                        Download spec
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={async () => {
                          if (!accessToken || !API_URL) return;
                          setStripeLoadingId(project.id);
                          setStripeResult(null);
                          try {
                            const res = await fetch(
                              `${API_URL.replace(/\/$/, "")}/v1/founder/projects/${project.id}/create-stripe-product`,
                              {
                                method: "POST",
                                headers: {
                                  Authorization: `Bearer ${accessToken}`,
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify({ create_price: true, amount_cents: 999 }),
                              }
                            );
                            const data = (await res.json()) as { product_id?: string; price_id?: string | null; error?: string };
                            if (!res.ok) {
                              throw new Error(data.error ?? "Failed to create Stripe product");
                            }
                            setStripeResult({
                              projectId: project.id,
                              productId: data.product_id ?? "",
                              priceId: data.price_id ?? null,
                            });
                            setTimeout(() => setStripeResult(null), 8000);
                          } catch (e) {
                            setGenerateError(e instanceof Error ? e.message : "Stripe product creation failed");
                            setTimeout(() => setGenerateError(null), 5000);
                          } finally {
                            setStripeLoadingId(null);
                          }
                        }}
                        disabled={!accessToken || !API_URL || stripeLoadingId === project.id}
                        title="Create a Stripe product (and default price) from this spec. Requires STRIPE_SECRET_KEY in API (test mode by default)."
                      >
                        <CreditCard className="h-3 w-3" />
                        {stripeLoadingId === project.id ? "Creating…" : "Create Stripe product"}
                      </Button>
                      {stripeResult?.projectId === project.id && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400">
                          Created product {stripeResult.productId}
                          {stripeResult.priceId ? `, price ${stripeResult.priceId}` : ""}
                        </p>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={async () => {
                          if (!accessToken || !API_URL) return;
                          setDeployLoadingId(project.id);
                          setDeployResult(null);
                          try {
                            const res = await fetch(
                              `${API_URL.replace(/\/$/, "")}/v1/founder/projects/${project.id}/deploy`,
                              { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } }
                            );
                            const data = (await res.json()) as { triggered?: boolean; error?: string };
                            if (!res.ok) throw new Error(data.error ?? "Deploy failed");
                            setDeployResult({ projectId: project.id, triggered: data.triggered ?? false });
                            setTimeout(() => setDeployResult(null), 6000);
                          } catch (e) {
                            setGenerateError(e instanceof Error ? e.message : "Deploy failed");
                            setTimeout(() => setGenerateError(null), 5000);
                          } finally {
                            setDeployLoadingId(null);
                          }
                        }}
                        disabled={!accessToken || !API_URL || deployLoadingId === project.id}
                        title="Trigger Vercel deploy (requires VERCEL_DEPLOY_HOOK_URL in API)"
                      >
                        <Rocket className="h-3 w-3" />
                        {deployLoadingId === project.id ? "Deploying…" : "Deploy"}
                      </Button>
                      {deployResult?.projectId === project.id && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400">
                          {deployResult.triggered ? "Deploy triggered." : "Deploy requested."}
                        </p>
                      )}
                      <span className="text-xs text-muted-foreground self-center">
                        Use with <code className="bg-muted px-1 rounded">gen:landing --spec=./spec-{project.id.slice(0, 8)}.json</code>
                      </span>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
        )}
      </section>
    </PageShell>
  );
}
