/**
 * Analytics and error tracking: PostHog and Sentry.
 * Init only when env vars are set (no account required to run the app).
 * See docs/ENV_AND_API_KEYS.md for how to get keys.
 */

import posthog from "posthog-js";
import * as Sentry from "@sentry/react";

const posthogKey = process.env["NEXT_PUBLIC_POSTHOG_KEY"];
const posthogHost = process.env["NEXT_PUBLIC_POSTHOG_HOST"] ?? "https://app.posthog.com";
const sentryDsn = process.env["NEXT_PUBLIC_SENTRY_DSN"];

let posthogInited = false;

export function initAnalytics(): void {
  if (typeof window === "undefined") return;

  if (posthogKey) {
    posthog.init(posthogKey, {
      api_host: posthogHost,
      person_profiles: "identified_only",
    });
    posthogInited = true;
  }

  if (sentryDsn) {
    Sentry.init({
      dsn: sentryDsn,
      integrations: [Sentry.browserTracingIntegration()],
      tracesSampleRate: 0.1,
      replaysOnErrorSampleRate: 0.1,
    });
  }
}

export function captureEvent(name: string, properties?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  if (posthogInited) {
    posthog.capture(name, properties);
  }
}

export function setUser(id: string, email?: string): void {
  if (typeof window === "undefined") return;
  if (posthogInited) {
    posthog.identify(id);
    if (email) posthog.setPersonProperties({ email });
  }
  if (sentryDsn) {
    Sentry.setUser({ id, email });
  }
}

export { posthog, Sentry };
