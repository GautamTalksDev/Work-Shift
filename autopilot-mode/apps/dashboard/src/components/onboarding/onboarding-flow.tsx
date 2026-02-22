"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, Play, CheckSquare, ArrowRight, ArrowLeft } from "lucide-react";

const ONBOARDING_COMPLETED_KEY = "autopilot-onboarding-completed";

export function setOnboardingCompleted(): void {
  try {
    localStorage.setItem(ONBOARDING_COMPLETED_KEY, "1");
  } catch {
    // ignore
  }
}

export function isOnboardingCompleted(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_COMPLETED_KEY) === "1";
  } catch {
    return false;
  }
}

const STEPS = [
  {
    id: "slack",
    title: "Connect Slack",
    description: "Save your Slack bot token in Settings so approved messages can be sent.",
    action: "Go to Settings",
    href: "/settings",
    icon: Settings,
  },
  {
    id: "session",
    title: "Start a session",
    description: "Create an active session so workers and the dashboard use the same context.",
    action: "Start session on Overview",
    href: "/overview",
    icon: Play,
  },
  {
    id: "approvals",
    title: "Approvals: where drafts appear",
    description: "When the worker creates drafts (e.g. from Slack), they show up here. You approve or reject before anything is sent.",
    action: "Go to Approvals",
    href: "/approvals",
    icon: CheckSquare,
  },
] as const;

export function OnboardingFlow() {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const current = STEPS[stepIndex] ?? STEPS[0];
  const Icon = current.icon;
  const isLast = stepIndex === STEPS.length - 1;

  const complete = () => {
    setOnboardingCompleted();
    router.replace("/approvals");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-sm p-4">
      <Card className="w-full max-w-lg border-primary/30 bg-card shadow-xl">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Step {stepIndex + 1} of {STEPS.length}</span>
          </div>
          <CardTitle className="flex items-center gap-2 font-display text-xl">
            <Icon className="h-5 w-5 text-primary" aria-hidden />
            {current.title}
          </CardTitle>
          <p className="text-sm text-muted-foreground font-normal">{current.description}</p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3 pt-2">
          {isLast ? (
            <Button onClick={complete}>
              Done — go to Approvals
              <ArrowRight className="h-4 w-4 ml-1" aria-hidden />
            </Button>
          ) : (
            <Button asChild>
              <Link href={current.href}>{current.action}</Link>
            </Button>
          )}
          {stepIndex > 0 && (
            <Button variant="outline" onClick={() => setStepIndex((i) => i - 1)}>
              <ArrowLeft className="h-4 w-4 mr-1" aria-hidden />
              Back
            </Button>
          )}
          {!isLast && (
            <Button variant="ghost" onClick={() => setStepIndex((i) => i + 1)}>
              Next
            </Button>
          )}
          <Button variant="ghost" size="sm" className="text-muted-foreground ml-auto" onClick={complete}>
            Skip
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
