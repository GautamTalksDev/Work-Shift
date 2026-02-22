"use client";

import { useEffect } from "react";
import { useAuth } from "@/providers/auth-provider";
import { initAnalytics, setUser } from "@/lib/analytics";

/**
 * Inits PostHog and Sentry when keys are set; identifies user when logged in.
 * No-op when NEXT_PUBLIC_POSTHOG_KEY and NEXT_PUBLIC_SENTRY_DSN are unset.
 */
export function AnalyticsInit() {
  const { user } = useAuth();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    if (user?.id) {
      setUser(user.id, user.email ?? undefined);
    }
  }, [user?.id, user?.email]);

  return null;
}
