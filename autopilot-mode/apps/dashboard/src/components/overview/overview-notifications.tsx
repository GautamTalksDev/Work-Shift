"use client";

import { useEffect, useRef, useState } from "react";

const BROWSER_NOTIFY_KEY = "overview-browser-notify-enabled";
const SOUND_MUTED_KEY = "overview-sound-muted";
const DAILY_TARGET_KEY = "overview-daily-approval-target";

export function useOverviewNotifications(
  pendingApprovals: number,
  lastApprovalRequestedCount: number
) {
  const [browserNotifyEnabled, setBrowserNotifyEnabled] = useState(false);
  const [soundMuted, setSoundMuted] = useState(true);
  const [dailyTarget, setDailyTarget] = useState(10);
  const prevPendingRef = useRef(pendingApprovals);
  const hasRequestedPermission = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(BROWSER_NOTIFY_KEY);
    setBrowserNotifyEnabled(stored === "true");
    const storedMuted = localStorage.getItem(SOUND_MUTED_KEY);
    setSoundMuted(storedMuted !== "false");
    const target = localStorage.getItem(DAILY_TARGET_KEY);
    if (target) setDailyTarget(parseInt(target, 10) || 10);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(BROWSER_NOTIFY_KEY, String(browserNotifyEnabled));
  }, [browserNotifyEnabled]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(SOUND_MUTED_KEY, String(soundMuted));
  }, [soundMuted]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(DAILY_TARGET_KEY, String(dailyTarget));
  }, [dailyTarget]);

  const requestNotificationPermission = async () => {
    if (!("Notification" in window) || hasRequestedPermission.current) return;
    hasRequestedPermission.current = true;
    const permission = await Notification.requestPermission();
    setBrowserNotifyEnabled(permission === "granted");
  };

  useEffect(() => {
    const prev = prevPendingRef.current;
    if (pendingApprovals > prev && prev >= 0) {
      if (browserNotifyEnabled && "Notification" in window && Notification.permission === "granted") {
        new Notification("Mission control", {
          body: `New approval requested (${pendingApprovals} pending).`,
          icon: "/favicon.ico",
        });
      }
      if (!soundMuted) {
        try {
          const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.1, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.2);
        } catch {
          // ignore
        }
      }
    }
    prevPendingRef.current = pendingApprovals;
  }, [pendingApprovals, browserNotifyEnabled, soundMuted]);

  return {
    browserNotifyEnabled,
    setBrowserNotifyEnabled,
    soundMuted,
    setSoundMuted,
    dailyTarget,
    setDailyTarget,
    requestNotificationPermission,
  };
}
