import type { DashboardConfig } from "@/config";
import { createHttpAdapter } from "./http-adapter";
import { createMockAdapter } from "./mock-adapter";
import { createPlanFileClient } from "./plan-source/client";
import type { ReadPort } from "./ports";

/** Source selection by configuration only (FR-DB-MOK-002.2). No fallback from runtime to mock (OD-DB-14). */
export function createSource(cfg: DashboardConfig): ReadPort {
  if (cfg.source === "mock") return createMockAdapter();
  return createHttpAdapter({
    baseUrl: cfg.coreBaseUrl,
    plan: cfg.planSource === "file" ? createPlanFileClient() : undefined,
  });
}