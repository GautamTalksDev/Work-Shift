"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Rocket, Check, Circle, ArrowRight, ExternalLink } from "lucide-react";
import type { LaunchedProjectRow } from "@/lib/overview-types";
import type { EventStreamRow } from "@autopilot-mode/database";
import { cn } from "@/lib/utils";

interface FounderSectionProps {
  projects: LaunchedProjectRow[];
  events: EventStreamRow[];
}

function getDeployedUrl(projectId: string, events: EventStreamRow[]): string | null {
  const deployed = events.find(
    (e) =>
      e.event_type === "founder.project.deployed" &&
      (e.payload as Record<string, unknown>)?.["project_id"] === projectId
  );
  if (!deployed) return null;
  const url = (deployed.payload as Record<string, unknown>)?.["url"];
  return typeof url === "string" ? url : null;
}

export function FounderSection({ projects, events }: FounderSectionProps) {
  const hasDeployed = events.some((e) => e.event_type === "founder.project.deployed");

  return (
    <Card className="border-border/80 bg-card/80 card-glow-emerald backdrop-blur-sm overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Rocket className="h-4 w-4 text-emerald-500" />
            Founder
          </CardTitle>
          <Link href="/founder">
            <Button variant="ghost" size="sm" className="h-8 gap-1">
              Open <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <div className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/20 px-4 py-2 text-xs">
          <span className="flex items-center gap-1.5">
            <Circle className="h-3.5 w-3.5 text-emerald-500/80" />
            Created
          </span>
          <span className="h-px flex-1 mx-2 bg-border" />
          <span
            className={cn(
              "flex items-center gap-1.5",
              hasDeployed ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
            )}
          >
            <Check className="h-3.5 w-3.5" />
            Deployed
          </span>
        </div>
        {projects.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No projects yet. Generate from Founder to see them here.
          </p>
        ) : (
          <ul className="space-y-2">
            {projects.map((proj) => {
              const url = getDeployedUrl(proj.id, events) ?? (proj.payload?.["url"] as string | undefined);
              const deployed = !!url || events.some(
                (e) =>
                  e.event_type === "founder.project.deployed" &&
                  (e.payload as Record<string, unknown>)?.["project_id"] === proj.id
              );
              return (
                <li
                  key={proj.id}
                  className="flex items-center justify-between rounded-lg bg-muted/20 px-3 py-2 text-sm"
                >
                  <span className="font-medium truncate">{proj.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        "text-xs",
                        deployed ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                      )}
                    >
                      {deployed ? "Deployed" : "Created"}
                    </span>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Open URL"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
