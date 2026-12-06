"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActionProvider } from "@/actions/ActionContext";
import type { ReadPort } from "@/data/ports";

export interface DashboardState {
  source: ReadPort;
  refreshKey: number;
  lastRefresh: Date | null;
  pollIntervalMs: number;
  refresh(): void;
  markRefreshed(): void;
}

const Ctx = createContext<DashboardState | null>(null);

/** Holds the active source, manual refresh, optional polling (0 disables) and the last refresh time (FR-DB-INT-003). */
export function DashboardProvider({
  source, pollIntervalMs = 0, children,
}: { source: ReadPort; pollIntervalMs?: number; children: ReactNode }) {
  const [refreshKey, setKey] = useState(0);
  const [lastRefresh, setLast] = useState<Date | null>(null);
  const refresh = useCallback(() => setKey((k) => k + 1), []);
  const markRefreshed = useCallback(() => setLast(new Date()), []);
  useEffect(() => {
    if (pollIntervalMs <= 0) return;
    const t = setInterval(refresh, pollIntervalMs);
    return () => clearInterval(t);
  }, [pollIntervalMs, refresh]);
  const value = useMemo(
    () => ({ source, refreshKey, lastRefresh, pollIntervalMs, refresh, markRefreshed }),
    [source, refreshKey, lastRefresh, pollIntervalMs, refresh, markRefreshed],
  );
  return (
    <Ctx.Provider value={value}>
      <ActionProvider>{children}</ActionProvider>
    </Ctx.Provider>
  );
}

export function useDashboard(): DashboardState {
  const v = useContext(Ctx);
  if (!v) throw new Error("DashboardProvider is missing");
  return v;
}