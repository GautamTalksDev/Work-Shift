"use client";

import { useDemoMode } from "@/providers/demo-mode-provider";
import { FlaskConical } from "lucide-react";

const isTestModeEnv = (): boolean => {
  const v = process.env["NEXT_PUBLIC_TEST_MODE"];
  if (v === undefined || v === "") return false;
  return v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "yes";
};

/**
 * Persistent banner when running in test/demo mode so users don't mistake it for production.
 * Shown when NEXT_PUBLIC_TEST_MODE is set or when Demo mode (Flask) is on.
 */
export function TestModeBanner() {
  const { demoMode } = useDemoMode();
  const envTest = isTestModeEnv();
  const show = demoMode || envTest;
  if (!show) return null;

  return (
    <div
      className="flex items-center justify-center gap-2 px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-medium"
      role="status"
      aria-live="polite"
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        {demoMode && envTest
          ? "Test mode (demo data + test env)"
          : demoMode
            ? "Demo mode — showing seed data"
            : "Test mode — not production"}
      </span>
    </div>
  );
}
