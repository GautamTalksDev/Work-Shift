"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Bell,
  BellRing,
  MessageSquare,
  Send,
  CheckSquare,
  Clock,
  Rocket,
  Globe,
  ArrowRight,
} from "lucide-react";
import type { EventCounts } from "@/lib/overview-types";
import { cn } from "@/lib/utils";

interface StatsCardsProps {
  counts: EventCounts;
  pendingApprovals: number;
  sessionStatus?: string;
  sessionCreatedAt?: string;
  /** When true, only show primary KPIs (Notifications, Answered, Pending, Session, Messages sent) */
  primaryOnly?: boolean;
}

function formatUptime(createdAt: string): string {
  const start = new Date(createdAt).getTime();
  const now = Date.now();
  const diffMs = now - start;
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return "< 1m";
}

const KPI_ITEMS: Array<{
  key: keyof EventCounts;
  label: string;
  icon: typeof Bell;
  href?: string;
  glowClass: string;
  linkLabel?: string;
}> = [
  {
    key: "approval_requested",
    label: "Notifications",
    icon: Bell,
    href: "/approvals",
    glowClass: "card-glow-amber",
    linkLabel: "Open",
  },
  {
    key: "approval_approved",
    label: "Answered",
    icon: BellRing,
    href: "/approvals",
    glowClass: "card-glow-amber",
    linkLabel: "Open",
  },
  {
    key: "corporate_drafted",
    label: "Messages drafted",
    icon: MessageSquare,
    href: "/corporate",
    glowClass: "card-glow-cyan",
    linkLabel: "Open",
  },
  {
    key: "corporate_sent",
    label: "Messages sent",
    icon: Send,
    href: "/corporate",
    glowClass: "card-glow-cyan",
    linkLabel: "Open",
  },
  {
    key: "pending",
    label: "Pending approvals",
    icon: CheckSquare,
    href: "/approvals",
    glowClass: "card-glow-amber",
    linkLabel: "Open",
  },
  {
    key: "founder_created",
    label: "Projects created",
    icon: Rocket,
    href: "/founder",
    glowClass: "card-glow-emerald",
    linkLabel: "Open",
  },
  {
    key: "founder_deployed",
    label: "Projects deployed",
    icon: Globe,
    href: "/founder",
    glowClass: "card-glow-emerald",
    linkLabel: "Open",
  },
  {
    key: "session_started",
    label: "Session",
    icon: Clock,
    glowClass: "",
    linkLabel: "Live",
  },
];

const PRIMARY_KPI_KEYS: Set<keyof EventCounts | "pending"> = new Set([
  "approval_requested",
  "approval_approved",
  "pending",
  "session_started",
  "corporate_sent",
]);

export function StatsCards({
  counts,
  pendingApprovals,
  sessionStatus,
  sessionCreatedAt,
  primaryOnly = false,
}: StatsCardsProps) {
  const displayCounts = { ...counts, pending: pendingApprovals };
  const sessionUptime =
    sessionStatus === "active" && sessionCreatedAt
      ? formatUptime(sessionCreatedAt)
      : sessionStatus ?? "—";

  const items = primaryOnly
    ? KPI_ITEMS.filter((item) => PRIMARY_KPI_KEYS.has(item.key as keyof EventCounts | "pending"))
    : KPI_ITEMS;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
      {items.map((item) => {
        const value =
          item.key === "session_started"
            ? sessionUptime
            : String((displayCounts as Record<string, number>)[item.key] ?? 0);
        const href = item.key === "session_started" ? "/live" : item.href;
        const Icon = item.icon;
        return (
          <Card
            key={item.key}
            className={cn(
              "border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:shadow-md hover:border-primary/30",
              item.glowClass
            )}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Icon
                    className={cn(
                      "h-4 w-4",
                      item.glowClass.includes("amber") && "text-amber-500",
                      item.glowClass.includes("cyan") && "text-cyan-500",
                      item.glowClass.includes("emerald") && "text-emerald-500"
                    )}
                  />
                  {item.label}
                </CardTitle>
                {href && (
                  <Link href={href}>
                    <Button variant="ghost" size="sm" className="h-8 gap-1">
                      {item.key === "session_started" ? "Live" : item.linkLabel}{" "}
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </Link>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-lg font-semibold tabular-nums text-foreground">
                {value}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
