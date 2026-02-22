"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Radio,
  CheckSquare,
  Briefcase,
  Rocket,
  Settings,
  LogOut,
  FlaskConical,
  PanelLeftClose,
  PanelLeft,
  FileText,
  HelpCircle,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import { useDemoMode } from "@/providers/demo-mode-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { useDashboardStatus } from "@/hooks/use-dashboard-status";
import { usePendingApprovalsCount } from "@/hooks/use-pending-approvals-count";
import { STATUS_URL, SUPPORT_EMAIL } from "@/lib/docs-urls";

const SIDEBAR_EXPANDED_KEY = "sidebar-expanded";

const navItems = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/live", label: "Live", icon: Radio },
  { href: "/approvals", label: "Approvals", icon: CheckSquare },
  { href: "/corporate", label: "Corporate", icon: Briefcase },
  { href: "/founder", label: "Founder", icon: Rocket },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { signOut, session: authSession } = useAuth();
  const { demoMode, toggleDemoMode } = useDemoMode();
  const { session: sessionRow, sessions, setSelectedSessionId } = useDashboardStatus();
  const pendingCount = usePendingApprovalsCount(
    sessionRow?.id ?? null,
    authSession?.access_token ?? null
  );
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_EXPANDED_KEY);
      setExpanded(stored === "1");
    } catch {
      setExpanded(false);
    }
  }, []);

  const toggleSidebar = () => {
    const next = !expanded;
    setExpanded(next);
    try {
      localStorage.setItem(SIDEBAR_EXPANDED_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-border bg-card transition-[width] duration-200 ease-out shrink-0",
        expanded ? "w-52" : "w-[4.25rem]"
      )}
    >
      {/* Product mark + tagline when expanded */}
      {expanded && (
        <div className="shrink-0 px-4 py-4 border-b border-border/80 space-y-3">
          <span className="font-display text-sm font-bold tracking-tight text-foreground">
            AUTOPILOT
          </span>
          <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
            AI approval inbox — approve before it sends
          </p>
          {sessions.length > 0 && (
            <div className="pt-1">
              <label htmlFor="sidebar-session-select" className="text-[10px] text-muted-foreground block mb-1">
                Session
              </label>
              <select
                id="sidebar-session-select"
                value={sessionRow?.id ?? ""}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSessionId(id || null);
                }}
                className="w-full rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                aria-label="Switch session"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name ?? s.id.slice(0, 8)} {s.status !== "active" ? `(${s.status})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1 p-2 flex-1 min-h-0">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href;
          const isApprovals = href === "/approvals";
          const showBadge = isApprovals && pendingCount > 0;
          return (
            <Link
              key={href}
              href={href}
              className="relative flex items-center"
              aria-current={isActive ? "page" : undefined}
              aria-label={showBadge ? `${label} (${pendingCount} pending)` : label}
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-r bg-primary shadow-[0_0_8px_hsl(var(--primary))]"
                  aria-hidden
                />
              )}
              <Button
                variant={isActive ? "secondary" : "ghost"}
                className={cn(
                  "w-full gap-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  expanded ? "justify-start" : "justify-center px-0",
                  isActive && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary"
                )}
                title={!expanded ? (showBadge ? `${label} (${pendingCount} pending)` : label) : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {expanded && <span>{label}</span>}
                {showBadge && (
                  <span className="ml-auto rounded-full bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-white min-w-[1.25rem] text-center">
                    {pendingCount}
                  </span>
                )}
              </Button>
            </Link>
          );
        })}
      </div>
      <div className="mt-auto border-t p-2 space-y-1">
        <Button
          variant={demoMode ? "secondary" : "ghost"}
          className={cn(
            "w-full gap-2",
            expanded ? "justify-start" : "justify-center px-0",
            demoMode && "bg-amber-500/20 text-amber-700 dark:text-amber-400"
          )}
          onClick={toggleDemoMode}
          title="Use random demo data on Overview (no backend required)"
        >
          <FlaskConical className="h-4 w-4 shrink-0" />
          {expanded && <span>Demo mode</span>}
        </Button>
        <div className={cn("flex items-center", expanded ? "px-2 py-1.5" : "justify-center py-1.5")}>
          <ThemeToggle compact={!expanded} />
        </div>
        <Button
          variant="ghost"
          className={cn(
            "w-full gap-2 text-muted-foreground justify-start",
            !expanded && "justify-center px-0"
          )}
          onClick={() => signOut()}
          title={!expanded ? "Sign out" : undefined}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {expanded && <span>Sign out</span>}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "w-full gap-2 text-muted-foreground",
            expanded ? "justify-start" : "justify-center px-0"
          )}
          asChild
        >
          <Link href="/docs" title="Docs">
            <FileText className="h-4 w-4 shrink-0" aria-hidden />
            {expanded && <span>Docs</span>}
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "w-full gap-2 text-muted-foreground",
            expanded ? "justify-start" : "justify-center px-0"
          )}
          asChild
        >
          <a
            href={STATUS_URL}
            target={STATUS_URL.startsWith("http") ? "_blank" : undefined}
            rel={STATUS_URL.startsWith("http") ? "noopener noreferrer" : undefined}
            title="Status"
          >
            <Activity className="h-4 w-4 shrink-0" aria-hidden />
            {expanded && <span>Status</span>}
          </a>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "w-full gap-2 text-muted-foreground",
            expanded ? "justify-start" : "justify-center px-0"
          )}
          asChild
        >
          <a
            href={SUPPORT_EMAIL ? `mailto:${SUPPORT_EMAIL}` : "/docs?doc=demo"}
            title="Help / Contact support"
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden />
            {expanded && <span>Help</span>}
          </a>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "w-full gap-2 text-muted-foreground border-border/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            expanded ? "justify-start" : "justify-center px-0"
          )}
          onClick={toggleSidebar}
          title={expanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
        >
          {expanded ? (
            <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <PanelLeft className="h-4 w-4 shrink-0" aria-hidden />
          )}
          {expanded && <span>Collapse</span>}
        </Button>
      </div>
    </aside>
  );
}
