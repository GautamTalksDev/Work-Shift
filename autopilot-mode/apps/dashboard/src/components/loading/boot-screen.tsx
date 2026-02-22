"use client";

import { useEffect, useState, useCallback } from "react";

const PHASES = ["BOOT", "INIT", "CONNECT", "CALIBRATE", "LAUNCH"] as const;

type BootScreenProps = {
  onSkip?: () => void;
};

const BOOT_LOG_LINES = [
  "Connecting to session provider...",
  "Loading mission control state...",
  "Connecting to event stream...",
  "Verifying API connectivity...",
  "Loading tone model...",
  "Calibrating realtime feed...",
  "Spinning up overview pipeline...",
  "Running pre-flight checks...",
  "ALL SYSTEMS NOMINAL · LAUNCHING WORKSHIFT",
];

const DURATION_MS = 2800;
const LOG_INTERVAL_MS = 220;

export function BootScreen({ onSkip }: BootScreenProps) {
  const [progress, setProgress] = useState(0);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [visibleLogLines, setVisibleLogLines] = useState(0);

  const handleSkip = useCallback(() => {
    onSkip?.();
  }, [onSkip]);

  useEffect(() => {
    const start = Date.now();
    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - start;
      const p = Math.min(100, (elapsed / DURATION_MS) * 100);
      setProgress(p);
      const newPhase = Math.min(
        PHASES.length - 1,
        Math.floor((p / 100) * PHASES.length)
      );
      setPhaseIndex(newPhase);
    }, 50);
    return () => clearInterval(progressInterval);
  }, []);

  useEffect(() => {
    if (visibleLogLines >= BOOT_LOG_LINES.length) return;
    const t = setTimeout(() => {
      setVisibleLogLines((n) => n + 1);
    }, LOG_INTERVAL_MS);
    return () => clearTimeout(t);
  }, [visibleLogLines]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background bg-grid-subtle p-6 overflow-hidden">
      {/* Top status */}
      <div className="flex items-center gap-2 mb-8 animate-boot-glow">
        <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_hsl(160_84%_39%_/_0.8)]" />
        <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
          SYSTEM READY
        </span>
      </div>

      {/* Title */}
      <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-6">
        AUTOPILOT
      </h1>

      {/* Main progress bar */}
      <div className="w-full max-w-md h-2 rounded-full bg-muted overflow-hidden mb-2">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground mb-4 flex items-center gap-2">
        <span className="text-emerald-500">✓</span> ALL SYSTEMS GO – LAUNCHING
      </p>
      {onSkip && (
        <button
          type="button"
          onClick={handleSkip}
          className="text-xs text-muted-foreground hover:text-foreground underline mb-6 transition-colors"
        >
          Skip
        </button>
      )}

      {/* Timeline */}
      <div className="w-full max-w-md mb-8 sm:mb-10 relative px-1">
        <div className="flex justify-between relative gap-0.5">
          {PHASES.map((label, i) => (
            <div key={label} className="flex flex-col items-center relative z-10 min-w-0 flex-1">
              <div
                className={`h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full border-2 transition-colors shrink-0 ${
                  i <= phaseIndex
                    ? "bg-emerald-500 border-emerald-500"
                    : "bg-transparent border-muted-foreground/40"
                }`}
              />
              <span
                className={`text-[9px] sm:text-[10px] font-medium mt-1 sm:mt-1.5 truncate max-w-full ${
                  i <= phaseIndex ? "text-foreground" : "text-muted-foreground/60"
                }`}
                title={label}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
        <div
          className="absolute top-[4px] sm:top-[5px] left-0 h-0.5 bg-emerald-500/80 rounded-full transition-all duration-200"
          style={{
            width: `${(phaseIndex / (PHASES.length - 1)) * 100}%`,
          }}
        />
        <div className="absolute top-[4px] sm:top-[5px] left-0 w-full h-0.5 bg-border rounded-full -z-0" />
        <span className="absolute -top-1 -right-1 text-[9px] sm:text-[10px] font-medium text-emerald-500">
          100%
        </span>
      </div>

      {/* Terminal / boot log card */}
      <div
        className="w-full max-w-lg rounded-lg border border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden shadow-xl card-glow-cyan"
        style={{ maxHeight: "min(240px, 50vh)" }}
      >
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border/80 bg-muted/30">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/90" />
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/90" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/90" />
          </div>
          <span className="text-xs text-muted-foreground flex-1 text-center font-medium">
            accomplish – boot log
          </span>
          <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            LIVE
          </span>
        </div>
        <div className="p-3 font-mono text-[11px] sm:text-xs overflow-y-auto" style={{ maxHeight: "min(180px, 40vh)" }}>
          {BOOT_LOG_LINES.slice(0, visibleLogLines).map((line, i) => (
            <div
              key={i}
              className="flex gap-2 py-0.5 animate-boot-log-line"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <span className="text-muted-foreground shrink-0 w-6">
                {String(i + 7).padStart(2, "0")}
              </span>
              <span className="text-muted-foreground shrink-0">&gt;</span>
              <span className="text-foreground truncate">
                {line.includes("ALL SYSTEMS")
                  ? line
                  : line.replace("...", "... ")}
              </span>
              {!line.includes("ALL SYSTEMS") && (
                <span className="text-emerald-500 shrink-0">[OK]</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
