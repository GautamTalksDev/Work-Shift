"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "overview-demo-mode";

type DemoModeState = {
  demoMode: boolean;
  setDemoMode: (on: boolean) => void;
  toggleDemoMode: () => void;
};

const DemoModeContext = createContext<DemoModeState | null>(null);

export function DemoModeProvider({ children }: { children: React.ReactNode }) {
  const [demoMode, setDemoModeState] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(STORAGE_KEY);
    setDemoModeState(stored === "true");
  }, []);

  const setDemoMode = useCallback((on: boolean) => {
    setDemoModeState(on);
    if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, String(on));
  }, []);

  const toggleDemoMode = useCallback(() => {
    setDemoModeState((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const value: DemoModeState = {
    demoMode,
    setDemoMode,
    toggleDemoMode,
  };

  return (
    <DemoModeContext.Provider value={value}>{children}</DemoModeContext.Provider>
  );
}

export function useDemoMode(): DemoModeState {
  const ctx = useContext(DemoModeContext);
  if (!ctx) {
    return {
      demoMode: false,
      setDemoMode: () => {},
      toggleDemoMode: () => {},
    };
  }
  return ctx;
}
