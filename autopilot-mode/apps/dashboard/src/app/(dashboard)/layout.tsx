"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { GlobalStatusStrip } from "@/components/layout/global-status-strip";
import { useAuth } from "@/providers/auth-provider";
import { SessionSelectionProvider } from "@/providers/session-selection-provider";
import { OverviewKeyboardShortcut } from "@/components/overview/overview-keyboard";
import { BootScreen } from "@/components/loading/boot-screen";
import { OnboardingFlow, isOnboardingCompleted } from "@/components/onboarding/onboarding-flow";
import { TestModeBanner } from "@/components/layout/test-mode-banner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    setShowOnboarding(!isOnboardingCompleted());
  }, [user, loading, router]);

  if (loading) {
    return <BootScreen />;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background bg-grid-subtle bg-brand-gradient">
        <p className="text-muted-foreground text-sm">Redirecting to login…</p>
      </div>
    );
  }

  return (
    <SessionSelectionProvider>
      <div className="flex h-screen overflow-hidden">
        <OverviewKeyboardShortcut />
        <Sidebar />
        <main className="flex-1 flex flex-col overflow-hidden bg-background bg-grid-subtle bg-brand-gradient">
          <TestModeBanner />
          <GlobalStatusStrip />
          <div className="flex-1 overflow-auto">{children}</div>
        </main>
        {showOnboarding && <OnboardingFlow />}
      </div>
    </SessionSelectionProvider>
  );
}
