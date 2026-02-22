"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "autopilot-selected-session-id";

type SessionSelectionState = {
  selectedSessionId: string | null;
  setSelectedSessionId: (id: string | null) => void;
};

const SessionSelectionContext = createContext<SessionSelectionState | null>(null);

export function SessionSelectionProvider({ children }: { children: React.ReactNode }) {
  const [selectedSessionId, setState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      setState(stored && stored.length > 0 ? stored : null);
    } catch {
      setState(null);
    }
    setHydrated(true);
  }, []);

  const setSelectedSessionId = useCallback((id: string | null) => {
    setState(id);
    try {
      if (id) {
        localStorage.setItem(STORAGE_KEY, id);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const value: SessionSelectionState = {
    selectedSessionId: hydrated ? selectedSessionId : null,
    setSelectedSessionId,
  };

  return (
    <SessionSelectionContext.Provider value={value}>
      {children}
    </SessionSelectionContext.Provider>
  );
}

export function useSessionSelection(): SessionSelectionState {
  const ctx = useContext(SessionSelectionContext);
  if (!ctx) {
    return {
      selectedSessionId: null,
      setSelectedSessionId: () => {},
    };
  }
  return ctx;
}
