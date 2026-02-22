"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const G_TIMEOUT_MS = 800;

export function OverviewKeyboardShortcut() {
  const router = useRouter();
  const pathname = usePathname();
  const lastKeyRef = useRef<string | null>(null);
  const lastKeyAtRef = useRef(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key?.toLowerCase?.();
      if (key == null || key === "") return;
      const now = Date.now();
      if (key === "g") {
        lastKeyRef.current = "g";
        lastKeyAtRef.current = now;
        return;
      }
      if (key === "o" && lastKeyRef.current === "g" && now - lastKeyAtRef.current < G_TIMEOUT_MS) {
        lastKeyRef.current = null;
        if (pathname === "/overview") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          router.push("/overview");
        }
      } else {
        lastKeyRef.current = null;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router, pathname]);
  return null;
}
