"use client";

interface LiveIndicatorProps {
  isLive: boolean;
  lastEventAt: string | null;
}

function formatLastEvent(iso: string): string {
  const d = new Date(iso);
  const sec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (sec < 10) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  return `${h}h ago`;
}

export function LiveIndicator({ isLive, lastEventAt }: LiveIndicatorProps) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span
        className={`inline-flex h-2 w-2 rounded-full ${
          isLive ? "bg-emerald-500 animate-pulse-dot" : "bg-muted-foreground/50"
        }`}
      />
      <span className={isLive ? "text-emerald-600 dark:text-emerald-400 font-medium" : "text-muted-foreground"}>
        {isLive ? "Receiving events" : "Not connected"}
      </span>
      {isLive && lastEventAt && (
        <span className="font-mono text-xs text-muted-foreground">
          Last: {formatLastEvent(lastEventAt)}
        </span>
      )}
    </div>
  );
}
