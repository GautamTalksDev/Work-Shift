"use client";

import { useEffect, useState, useCallback } from "react";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

/**
 * Returns the count of pending approvals for the given session.
 * Used by sidebar and global status strip to show "X pending".
 */
export function usePendingApprovalsCount(
  sessionId: string | null,
  accessToken: string | null
): number {
  const [count, setCount] = useState(0);

  const fetchCount = useCallback(async () => {
    if (!sessionId || !accessToken || !API_URL) {
      setCount(0);
      return;
    }
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/approvals?session_id=${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { approvals?: { status: string }[] };
      const list = data.approvals ?? [];
      setCount(list.filter((a) => a.status === "pending").length);
    } catch {
      setCount(0);
    }
  }, [sessionId, accessToken]);

  useEffect(() => {
    fetchCount();
    const t = setInterval(fetchCount, 30000);
    return () => clearInterval(t);
  }, [fetchCount]);

  return count;
}
