"use client";

import { Bell, BellOff, Volume2, VolumeX } from "lucide-react";
import { useOverviewNotifications } from "./overview-notifications";
import { cn } from "@/lib/utils";

interface OverviewExtrasProps {
  pendingApprovals: number;
  approvalAnsweredInRange: number;
}

export function OverviewExtras({ pendingApprovals, approvalAnsweredInRange }: OverviewExtrasProps) {
  const {
    browserNotifyEnabled,
    setBrowserNotifyEnabled,
    soundMuted,
    setSoundMuted,
    dailyTarget,
    setDailyTarget,
    requestNotificationPermission,
  } = useOverviewNotifications(pendingApprovals, 0);

  const progress = dailyTarget > 0 ? Math.min(100, (approvalAnsweredInRange / dailyTarget) * 100) : 0;

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border/80 bg-card/50 backdrop-blur-sm px-4 py-2 text-sm">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">Notifications</span>
        <button
          type="button"
          onClick={() =>
            browserNotifyEnabled
              ? setBrowserNotifyEnabled(false)
              : requestNotificationPermission()
          }
          className={cn(
            "rounded-md p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            browserNotifyEnabled
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-muted-foreground hover:text-foreground"
          )}
          title={browserNotifyEnabled ? "Browser notifications on" : "Enable browser notifications"}
        >
          {browserNotifyEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">Sound</span>
        <button
          type="button"
          onClick={() => setSoundMuted(!soundMuted)}
          className={cn(
            "rounded-md p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            !soundMuted ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
          title={soundMuted ? "Unmute" : "Mute"}
        >
          {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">Daily target</span>
        <input
          type="number"
          min={1}
          max={99}
          value={dailyTarget}
          onChange={(e) => setDailyTarget(parseInt(e.target.value, 10) || 10)}
          className="w-12 rounded border border-input bg-background px-1.5 py-0.5 text-center text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
        <span className="text-muted-foreground">
          {approvalAnsweredInRange} / {dailyTarget}
        </span>
        <div className="w-20 h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
