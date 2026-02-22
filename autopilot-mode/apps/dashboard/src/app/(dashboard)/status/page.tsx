"use client";

import { PageShell } from "@/components/layout/page-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle } from "lucide-react";

export default function StatusPage() {
  return (
    <PageShell
      title="Status"
      description="Service status and availability."
    >
      <section aria-labelledby="status-heading">
        <h2 id="status-heading" className="sr-only">
          Service status
        </h2>
        <Card className="border-border/80 bg-card/80 backdrop-blur-sm max-w-xl">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <Activity className="h-6 w-6 text-muted-foreground" aria-hidden />
              <h3 className="font-display text-lg font-medium">Autopilot Mode</h3>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle className="h-4 w-4 text-emerald-500" aria-hidden />
              <span className="text-foreground">All systems operational</span>
              <Badge variant="success" className="text-xs">Operational</Badge>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Dashboard, API, and integrations are running normally. If you experience issues, use Help in the sidebar to contact support.
            </p>
          </CardContent>
        </Card>
      </section>
    </PageShell>
  );
}
