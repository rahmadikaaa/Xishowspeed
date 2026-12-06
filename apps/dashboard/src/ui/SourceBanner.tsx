"use client";
import { useDashboard } from "./DashboardContext";

/** Active source, MOCK label and refresh controls (FR-DB-NAV-002, FR-DB-INT-003). */
export function SourceBanner() {
  const { source, lastRefresh, refresh, pollIntervalMs } = useDashboard();
  const mock = source.id === "mock";
  return (
    <header className="flex flex-wrap items-center gap-3 border-b bg-gray-50 px-4 py-2 text-sm" data-testid="source-banner">
      <span>
        Source: <strong data-testid="source-name">{mock ? "Mock" : "Runtime"}</strong>
      </span>
      {mock && (
        <span className="rounded bg-amber-200 px-2 py-0.5 font-bold text-amber-900" data-testid="mock-label">MOCK DATA</span>
      )}
      <span data-testid="last-refresh">
        Last refresh: {lastRefresh ? lastRefresh.toISOString() : "never"}
      </span>
      <span>{pollIntervalMs > 0 ? `Polling every ${pollIntervalMs} ms` : "Polling off"}</span>
      <button type="button" onClick={refresh} className="rounded border bg-white px-2 py-0.5">Refresh</button>
    </header>
  );
}