// Dashboard configuration from environment (no credentials). NEXT_PUBLIC_* values are inlined at build time.
export type SourceKind = "mock" | "runtime";
export interface DashboardConfig {
  source: SourceKind;
  coreBaseUrl: string;
  pollIntervalMs: number;
  planSource: "file" | "none";
}

export function readConfig(env: Record<string, string | undefined>): DashboardConfig {
  const poll = Number(env.NEXT_PUBLIC_POLL_INTERVAL_MS ?? 0);
  return {
    source: env.NEXT_PUBLIC_DASHBOARD_SOURCE === "runtime" ? "runtime" : "mock",
    coreBaseUrl: env.NEXT_PUBLIC_CORE_BASE_URL || "http://localhost:8000/api/v1",
    pollIntervalMs: Number.isFinite(poll) && poll > 0 ? poll : 0,
    planSource: env.NEXT_PUBLIC_DASHBOARD_PLAN_SOURCE === "file" ? "file" : "none",
  };
}

// Literal property access so the bundler can inline each variable.
export const config = readConfig({
  NEXT_PUBLIC_DASHBOARD_SOURCE: process.env.NEXT_PUBLIC_DASHBOARD_SOURCE,
  NEXT_PUBLIC_CORE_BASE_URL: process.env.NEXT_PUBLIC_CORE_BASE_URL,
  NEXT_PUBLIC_POLL_INTERVAL_MS: process.env.NEXT_PUBLIC_POLL_INTERVAL_MS,
  NEXT_PUBLIC_DASHBOARD_PLAN_SOURCE: process.env.NEXT_PUBLIC_DASHBOARD_PLAN_SOURCE,
});