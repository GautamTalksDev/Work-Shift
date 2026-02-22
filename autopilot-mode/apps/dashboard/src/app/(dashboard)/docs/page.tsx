"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DOCS } from "@/lib/docs-urls";
import { FileText, ExternalLink } from "lucide-react";

const DOC_ITEMS = [
  { key: "demo", label: "Demo in 5 minutes", href: DOCS.demo, description: "Get a working demo with seed data." },
  { key: "make-slack", label: "Make.com + Slack integration", href: DOCS.makeAndSlack, description: "Connect Slack and Make.com so drafts appear in Approvals." },
  { key: "workers", label: "How to run workers", href: DOCS.howToRunWorkers, description: "Run the Slack draft worker so approval items appear." },
  { key: "founder", label: "Founder → Landing page", href: DOCS.founderToLanding, description: "Turn a Founder spec into a landing page (CLI/spec flow)." },
] as const;

export default function DocsPage() {
  const searchParams = useSearchParams();
  const highlight = searchParams.get("doc") ?? null;

  return (
    <PageShell title="Docs" description="Key guides to get Autopilot running.">
      <SectionHeading id="docs-heading">Docs</SectionHeading>
      <p className="text-sm text-muted-foreground mb-6">
        Key guides to get Autopilot running. If you set <code className="bg-muted px-1 rounded text-xs">NEXT_PUBLIC_DOCS_BASE_URL</code> to your repo docs folder, links open there; otherwise they stay in-app.
      </p>
      <div className="space-y-3">
        {DOC_ITEMS.map((item) => {
          const isExternal = item.href.startsWith("http");
          const isHighlight = highlight === item.key;
          return (
            <Card
              key={item.key}
              className={
                isHighlight
                  ? "border-primary/40 bg-primary/5"
                  : "border-border/80 bg-card/80 backdrop-blur-sm hover:border-primary/20"
              }
            >
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" aria-hidden />
                  <div>
                    <p className="font-medium text-foreground">{item.label}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{item.description}</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" asChild>
                  {isExternal ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer">
                      Open <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                  ) : (
                    <Link href={item.href}>View</Link>
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </PageShell>
  );
}
