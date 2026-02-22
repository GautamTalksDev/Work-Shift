"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { EventCounts } from "@/lib/overview-types";
import type { DeviceView } from "@/lib/overview-types";
import { Smartphone, Tablet, Laptop } from "lucide-react";
import { cn } from "@/lib/utils";

interface DevicePreviewProps {
  counts: EventCounts;
  pendingApprovals: number;
}

const DEVICE_OPTIONS: { value: DeviceView; label: string; Icon: typeof Smartphone }[] = [
  { value: "phone", label: "Phone", Icon: Smartphone },
  { value: "tablet", label: "Tablet", Icon: Tablet },
  { value: "laptop", label: "Laptop", Icon: Laptop },
];

const WORK_DONE_ITEMS: Array<{ key: keyof EventCounts | "pending"; label: string }> = [
  { key: "approval_requested", label: "Notifications received" },
  { key: "approval_approved", label: "Notifications answered" },
  { key: "corporate_drafted", label: "Messages drafted" },
  { key: "corporate_sent", label: "Messages sent" },
  { key: "founder_created", label: "Projects created" },
  { key: "founder_deployed", label: "Projects deployed" },
  { key: "pending", label: "Pending approvals" },
];

export function DevicePreview({ counts, pendingApprovals }: DevicePreviewProps) {
  const [deviceView, setDeviceView] = useState<DeviceView>("phone");
  const displayCounts = { ...counts, pending: pendingApprovals };

  return (
    <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Device preview</CardTitle>
        <div className="flex gap-1 rounded-lg border border-border/80 bg-muted/20 p-1 w-fit mt-2">
          {DEVICE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDeviceView(opt.value)}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all duration-200",
                deviceView === opt.value
                  ? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
              )}
            >
              <opt.Icon className="h-4 w-4" />
              {opt.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex justify-center p-6 bg-gradient-to-b from-muted/30 to-transparent rounded-xl">
          {/* Phone */}
          {deviceView === "phone" && (
            <div className="relative drop-shadow-2xl">
              <div className="w-[280px] rounded-[2.5rem] p-2 bg-neutral-800 dark:bg-neutral-900 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.05),0_20px_50px_-12px_rgba(0,0,0,0.5)]">
                {/* Notch / Dynamic Island */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-black rounded-b-2xl z-10" />
                <div className="rounded-[2rem] overflow-hidden bg-background border border-border/60 min-h-[420px] mt-4">
                  <div className="pt-6 px-4 pb-3 border-b border-border/60 bg-muted/20">
                    <p className="text-xs font-semibold text-foreground truncate">Work done</p>
                    <p className="text-[10px] text-muted-foreground">This session</p>
                  </div>
                  <div className="p-3 overflow-y-auto max-h-[340px] space-y-2">
                    {WORK_DONE_ITEMS.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between rounded-lg bg-muted/20 px-2.5 py-2"
                      >
                        <span className="text-[11px] text-muted-foreground truncate flex-1 mr-2">
                          {item.label}
                        </span>
                        <span className="text-xs font-semibold tabular-nums text-foreground shrink-0">
                          {(displayCounts as Record<string, number>)[item.key] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tablet */}
          {deviceView === "tablet" && (
            <div className="relative drop-shadow-2xl">
              <div className="w-[420px] rounded-[1.75rem] p-3 bg-neutral-800 dark:bg-neutral-900 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.05),0_25px_60px_-15px_rgba(0,0,0,0.45)]">
                <div className="rounded-[1.25rem] overflow-hidden bg-background border border-border/60 min-h-[320px]">
                  <div className="p-4 border-b border-border/60 bg-muted/20">
                    <p className="text-sm font-semibold text-foreground">Work done</p>
                    <p className="text-xs text-muted-foreground">This session · at a glance</p>
                  </div>
                  <div className="p-4 overflow-y-auto max-h-[280px] grid grid-cols-2 gap-2">
                    {WORK_DONE_ITEMS.map((item) => (
                      <div
                        key={item.key}
                        className="flex flex-col rounded-xl bg-muted/20 p-3 border border-border/40"
                      >
                        <span className="text-xs text-muted-foreground mb-1">{item.label}</span>
                        <span className="text-lg font-semibold tabular-nums text-foreground">
                          {(displayCounts as Record<string, number>)[item.key] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Laptop */}
          {deviceView === "laptop" && (
            <div className="relative drop-shadow-2xl">
              {/* Screen */}
              <div className="w-[520px] rounded-t-xl overflow-hidden bg-neutral-800 dark:bg-neutral-900 pt-2 px-2 shadow-[0_0_0_2px_rgba(0,0,0,0.2)]">
                <div className="rounded-t-lg overflow-hidden bg-background border border-border/60 min-h-[280px]">
                  <div className="flex items-center gap-2 px-4 py-2 border-b border-border/60 bg-muted/20">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <p className="text-xs font-medium text-muted-foreground flex-1 text-center">
                      Work done
                    </p>
                    <div className="w-12" />
                  </div>
                  <div className="p-4 overflow-y-auto max-h-[220px]">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {WORK_DONE_ITEMS.map((item) => (
                        <div
                          key={item.key}
                          className="rounded-lg bg-muted/20 px-3 py-2 border border-border/40"
                        >
                          <span className="text-[10px] text-muted-foreground block truncate">
                            {item.label}
                          </span>
                          <span className="text-sm font-semibold tabular-nums text-foreground">
                            {(displayCounts as Record<string, number>)[item.key] ?? 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {/* Base */}
              <div className="w-[560px] h-6 -mt-1 mx-auto rounded-b-xl bg-neutral-700 dark:bg-neutral-800 shadow-[0_10px_30px_-5px_rgba(0,0,0,0.4)] flex items-end justify-center pb-1">
                <div className="w-24 h-1 rounded-full bg-neutral-600 dark:bg-neutral-700" />
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
