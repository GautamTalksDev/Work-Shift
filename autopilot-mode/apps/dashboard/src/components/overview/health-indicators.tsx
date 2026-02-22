"use client";

import { Wifi, WifiOff, Radio, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface HealthIndicatorsProps {
  isRealtimeConnected: boolean;
  apiReachable: boolean | null;
}

export function HealthIndicators({
  isRealtimeConnected,
  apiReachable,
}: HealthIndicatorsProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
          isRealtimeConnected
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
            : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
        )}
      >
        {isRealtimeConnected ? (
          <>
            <Radio className="h-3.5 w-3.5" />
            Live feed connected
          </>
        ) : (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Reconnecting…
          </>
        )}
      </span>
      {apiReachable !== null && (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
            apiReachable
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              : "bg-destructive/15 text-destructive"
          )}
        >
          {apiReachable ? (
            <>
              <Wifi className="h-3.5 w-3.5" />
              API reachable
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5" />
              API unreachable
            </>
          )}
        </span>
      )}
    </div>
  );
}
