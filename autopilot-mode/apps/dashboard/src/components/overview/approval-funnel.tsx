"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle, XCircle, Clock } from "lucide-react";
import type { ApprovalFunnelData } from "@/lib/overview-types";
import { cn } from "@/lib/utils";

interface ApprovalFunnelProps {
  funnel: ApprovalFunnelData;
}

export function ApprovalFunnel({ funnel }: ApprovalFunnelProps) {
  const { requested, approved, rejected, pending, decidedInRange, avgDecisionMinutes } = funnel;
  const total = requested || 1;
  const approvedPct = (approved / total) * 100;
  const rejectedPct = (rejected / total) * 100;
  const pendingPct = (pending / total) * 100;

  if (requested === 0) {
    return (
      <Card className="border-border/80 bg-card/80 card-glow-amber backdrop-blur-sm overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Approval funnel</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-muted-foreground">
            No approvals yet. They&apos;ll appear when the autopilot requests one.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/80 bg-card/80 card-glow-amber backdrop-blur-sm overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Approval funnel</CardTitle>
          <Link href="/approvals">
            <Button variant="ghost" size="sm" className="h-8 gap-1">
              Open <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <div className="flex gap-1 h-6 rounded-md overflow-hidden bg-muted/30">
          {approved > 0 && (
            <div
              className="bg-emerald-500/80 transition-all"
              style={{ width: `${approvedPct}%` }}
              title={`Approved: ${approved}`}
            />
          )}
          {rejected > 0 && (
            <div
              className="bg-destructive/60 transition-all"
              style={{ width: `${rejectedPct}%` }}
              title={`Rejected: ${rejected}`}
            />
          )}
          {pending > 0 && (
            <div
              className="bg-amber-500/60 transition-all"
              style={{ width: `${pendingPct}%` }}
              title={`Pending: ${pending}`}
            />
          )}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
            {approved} approved
          </span>
          <span className="flex items-center gap-1">
            <XCircle className="h-3.5 w-3.5 text-destructive" />
            {rejected} rejected
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            {pending} pending
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {decidedInRange} decided in range
          {avgDecisionMinutes != null && (
            <> · Avg. {Math.round(avgDecisionMinutes)} min to decision</>
          )}
        </p>
      </CardContent>
    </Card>
  );
}
