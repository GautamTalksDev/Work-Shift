"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Download } from "lucide-react";
import type { OverviewSession } from "@/lib/overview-types";
import type { EventCounts } from "@/lib/overview-types";
import { TIME_RANGE_OPTIONS } from "@/lib/overview-types";

interface CopyExportProps {
  session: OverviewSession | null;
  counts: EventCounts;
  pendingApprovals: number;
  timeRange: string;
  eventsCount: number;
  events: Array<{ event_type: string; created_at: string; payload?: unknown }>;
}

function buildSummary(
  session: OverviewSession | null,
  counts: EventCounts,
  pending: number,
  rangeLabel: string,
  eventsCount: number
): string {
  const name = session?.name ?? session?.id?.slice(0, 8) ?? "Session";
  const lines = [
    `Session: ${name}`,
    `Range: ${rangeLabel}`,
    `Events in range: ${eventsCount}`,
    `Notifications received: ${counts.approval_requested ?? 0}`,
    `Notifications answered: ${(counts.approval_approved ?? 0) + (counts.approval_rejected ?? 0)}`,
    `Messages drafted: ${counts.corporate_drafted ?? 0}`,
    `Messages sent: ${counts.corporate_sent ?? 0}`,
    `Pending approvals: ${pending}`,
    `Projects created: ${counts.founder_created ?? 0}`,
    `Projects deployed: ${counts.founder_deployed ?? 0}`,
  ];
  return lines.join("\n");
}

function eventsToCSV(events: Array<{ event_type: string; created_at: string; payload?: unknown }>): string {
  const header = "event_type,created_at,payload_preview";
  const rows = events.map((e) => {
    const preview =
      e.payload && typeof e.payload === "object" && !Array.isArray(e.payload)
        ? JSON.stringify(e.payload).slice(0, 100).replace(/"/g, '""')
        : "";
    return `${e.event_type},${e.created_at},"${preview}"`;
  });
  return [header, ...rows].join("\n");
}

function eventsToMarkdown(events: Array<{ event_type: string; created_at: string }>): string {
  const lines = ["# Recent events", "", "| Type | Time |", "|------|------|"];
  for (const e of events) {
    lines.push(`| ${e.event_type} | ${e.created_at} |`);
  }
  return lines.join("\n");
}

export function CopyExport({
  session,
  counts,
  pendingApprovals,
  timeRange,
  eventsCount,
  events,
}: CopyExportProps) {
  const [copied, setCopied] = useState(false);
  const rangeLabel = TIME_RANGE_OPTIONS.find((o) => o.value === timeRange)?.label ?? timeRange;

  const handleCopy = async () => {
    const text = buildSummary(
      session,
      counts,
      pendingApprovals,
      rangeLabel,
      eventsCount
    );
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportCSV = (events: Array<{ event_type: string; created_at: string; payload?: unknown }>) => {
    const csv = eventsToCSV(events);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `overview-events-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMarkdown = (events: Array<{ event_type: string; created_at: string }>) => {
    const md = eventsToMarkdown(events);
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `overview-events-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={handleCopy}
      >
        <Copy className="h-4 w-4" />
        {copied ? "Copied!" : "Copy summary"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() => handleExportCSV(events)}
      >
        <Download className="h-4 w-4" />
        Export CSV
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() => handleExportMarkdown(events)}
      >
        <Download className="h-4 w-4" />
        Export MD
      </Button>
    </div>
  );
}
