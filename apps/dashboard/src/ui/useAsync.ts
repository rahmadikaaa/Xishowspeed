"use client";
import { useEffect, useRef, useState } from "react";
import { useDashboard } from "./DashboardContext";

export interface AsyncState<T> {
  status: "loading" | "ready" | "error";
  data?: T;
  error?: unknown;
}

/**
 * Runs `fn` on mount, when `deps` change, and on every refresh tick. Stale data stays visible while a
 * refresh is in flight. A failed refresh replaces the data with the error. Success stamps "last refresh".
 */
export function useAsync<T>(fn: () => Promise<T>, deps: readonly unknown[] = []): AsyncState<T> {
  const { refreshKey, markRefreshed } = useDashboard();
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const fnRef = useRef(fn);
  // Runs before the fetch effect below (declaration order), so the latest `fn` is always used.
  useEffect(() => {
    fnRef.current = fn;
  });
  const depKey = JSON.stringify(deps);
  const lastDepKey = useRef(depKey);
  useEffect(() => {
    let live = true;
    if (lastDepKey.current !== depKey) {
      lastDepKey.current = depKey;
      setState({ status: "loading" });
    }
    fnRef.current().then(
      (data) => {
        if (!live) return;
        setState({ status: "ready", data });
        markRefreshed();
      },
      (error) => live && setState({ status: "error", error }),
    );
    return () => {
      live = false;
    };
  }, [refreshKey, depKey, markRefreshed]);
  return state;
}