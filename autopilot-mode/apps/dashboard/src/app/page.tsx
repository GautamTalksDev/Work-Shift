"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { BootScreen } from "@/components/loading/boot-screen";

const BOOT_MIN_MS = 2600;
const BOOT_MIN_MS_RETURNING = 400;
const RETURNING_USER_KEY = "autopilot-returning-user";

function getBootMinMs(): number {
  try {
    return localStorage.getItem(RETURNING_USER_KEY) === "1" ? BOOT_MIN_MS_RETURNING : BOOT_MIN_MS;
  } catch {
    return BOOT_MIN_MS;
  }
}

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [bootMinElapsed, setBootMinElapsed] = useState(true);
  const bootStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (loading) {
      bootStartRef.current = Date.now();
      setBootMinElapsed(false);
      const minMs = getBootMinMs();
      const t = setTimeout(() => setBootMinElapsed(true), minMs);
      return () => clearTimeout(t);
    }
    if (bootMinElapsed) return;
    const start = bootStartRef.current ?? Date.now();
    const minMs = getBootMinMs();
    const elapsed = Date.now() - start;
    const remaining = Math.max(0, minMs - elapsed);
    const t = setTimeout(() => setBootMinElapsed(true), remaining);
    return () => clearTimeout(t);
  }, [loading, bootMinElapsed]);

  useEffect(() => {
    if (loading || !bootMinElapsed) return;
    if (user) {
      try {
        localStorage.setItem(RETURNING_USER_KEY, "1");
      } catch {
        // ignore
      }
      router.replace("/approvals");
    } else {
      router.replace("/login");
    }
  }, [user, loading, bootMinElapsed, router]);

  return <BootScreen onSkip={() => setBootMinElapsed(true)} />;
}
