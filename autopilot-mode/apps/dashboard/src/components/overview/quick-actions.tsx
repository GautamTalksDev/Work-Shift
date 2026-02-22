"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error-message";
import { captureEvent } from "@/lib/analytics";
import { Pause, Square, Play, Plus, CheckSquare, Radio } from "lucide-react";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

interface QuickActionsProps {
  sessionId: string | null;
  sessionStatus: string | null;
  pendingApprovals: number;
  hasRecentActivity: boolean;
  accessToken: string | null;
  /** When true, Pause/End session are hidden (demo sessions are not real and API rejects them). */
  demoMode?: boolean;
}

export function QuickActions({
  sessionId,
  sessionStatus,
  pendingApprovals,
  hasRecentActivity,
  accessToken,
  demoMode = false,
}: QuickActionsProps) {
  const [patching, setPatching] = useState(false);
  const [patchError, setPatchError] = useState<string | null>(null);

  const [starting, setStarting] = useState(false);

  const isDemoSession = demoMode || (sessionId?.startsWith("demo-") ?? false);
  const canPause = !isDemoSession && sessionStatus === "active" && sessionId && API_URL && accessToken;
  const canEnd = !isDemoSession && sessionStatus === "active" && sessionId && API_URL && accessToken;
  const canResume = !isDemoSession && sessionStatus === "paused" && sessionId && API_URL && accessToken;
  const canStartNew = !isDemoSession && (sessionStatus === "ended" || !sessionId) && API_URL && accessToken;

  const patchStatus = async (status: "active" | "paused" | "ended") => {
    if (!sessionId || !API_URL || !accessToken) return;
    setPatchError(null);
    setPatching(true);
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/sessions/${sessionId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ status }),
        }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; details?: string };
        const msg = data.error ?? "Failed to update session";
        throw new Error(data.details ? `${msg}: ${data.details}` : msg);
      }
      window.dispatchEvent(new CustomEvent("overview-refresh"));
    } catch (e) {
      setPatchError(getApiErrorMessage(e, "Failed to update session"));
    } finally {
      setPatching(false);
    }
  };

  const startNewSession = async () => {
    if (!API_URL || !accessToken) return;
    setPatchError(null);
    setStarting(true);
    try {
      const res = await fetch(
        `${API_URL.replace(/\/$/, "")}/v1/sessions/start`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({}),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string; details?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to start session";
        throw new Error(data.details ? `${msg}: ${data.details}` : msg);
      }
      captureEvent("session_started", { session_id: data.id });
      if (data.id) {
        window.dispatchEvent(new CustomEvent("session-started", { detail: { sessionId: data.id } }));
      }
      window.dispatchEvent(new CustomEvent("overview-refresh"));
    } catch (e) {
      setPatchError(getApiErrorMessage(e, "Failed to start session"));
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {pendingApprovals > 0 && (
        <Link href="/approvals">
          <Button size="sm" className="gap-1.5 bg-amber-600 hover:bg-amber-700">
            <CheckSquare className="h-4 w-4" />
            Open Approvals ({pendingApprovals})
          </Button>
        </Link>
      )}
      {hasRecentActivity && (
        <Link href="/live">
          <Button variant="outline" size="sm" className="gap-1.5">
            <Radio className="h-4 w-4" />
            Open Live
          </Button>
        </Link>
      )}
      {canPause && (
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={patching}
          onClick={() => patchStatus("paused")}
        >
          <Pause className="h-4 w-4" />
          Pause session
        </Button>
      )}
      {canEnd && (
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={patching}
          onClick={() => patchStatus("ended")}
        >
          <Square className="h-4 w-4" />
          End session
        </Button>
      )}
      {canResume && (
        <Button
          size="sm"
          className="gap-1.5"
          disabled={patching}
          onClick={() => patchStatus("active")}
        >
          <Play className="h-4 w-4" />
          Resume session
        </Button>
      )}
      {canStartNew && (
        <Button
          size="sm"
          className="gap-1.5"
          disabled={starting}
          onClick={startNewSession}
        >
          <Plus className="h-4 w-4" />
          {starting ? "Starting…" : "Start new session"}
        </Button>
      )}
      {patchError && (
        <span className="text-xs text-destructive">{patchError}</span>
      )}
    </div>
  );
}
