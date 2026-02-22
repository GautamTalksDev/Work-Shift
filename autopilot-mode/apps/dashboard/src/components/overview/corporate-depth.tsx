"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageSquare, Send, ArrowRight } from "lucide-react";
import type { ChannelCount } from "@/lib/overview-types";
import type { EventCounts } from "@/lib/overview-types";
import { cn } from "@/lib/utils";

interface CorporateDepthProps {
  channelCounts: ChannelCount[];
  counts: EventCounts;
}

export function CorporateDepth({ channelCounts, counts }: CorporateDepthProps) {
  const drafted = counts.corporate_drafted ?? 0;
  const sent = counts.corporate_sent ?? 0;
  const total = drafted + sent || 1;
  const sentPct = (sent / total) * 100;

  if (drafted === 0 && sent === 0) {
    return (
      <Card className="border-border/80 bg-card/80 card-glow-cyan backdrop-blur-sm overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Corporate / Slack</CardTitle>
          <Link href="/corporate">
            <Button variant="ghost" size="sm" className="h-8 gap-1">
              Open <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-muted-foreground">
            No messages yet. Drafts and sent messages will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/80 bg-card/80 card-glow-cyan backdrop-blur-sm overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Corporate / Slack</CardTitle>
          <Link href="/corporate">
            <Button variant="ghost" size="sm" className="h-8 gap-1">
              Open <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-4">
        <div>
          <p className="text-xs text-muted-foreground mb-1">Draft → Sent</p>
          <div className="flex gap-1 h-5 rounded-md overflow-hidden bg-muted/30">
            <div
              className="bg-cyan-500/50 transition-all"
              style={{ width: `${100 - sentPct}%` }}
              title={`Drafted: ${drafted}`}
            />
            <div
              className="bg-cyan-500 transition-all"
              style={{ width: `${sentPct}%` }}
              title={`Sent: ${sent}`}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {drafted} drafted, {sent} sent
          </p>
        </div>
        {channelCounts.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2">Top channels</p>
            <ul className="space-y-1">
              {channelCounts.slice(0, 5).map((c) => (
                <li
                  key={c.channel}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-mono text-muted-foreground">
                    {c.channel}
                  </span>
                  <span className="tabular-nums font-medium">{c.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
