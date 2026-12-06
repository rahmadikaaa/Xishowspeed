import { parsePlanBundle } from "@/model/plan";
import { ValidationError } from "@/model/validate";
import { AdapterError } from "../errors";
import type { PlanSource } from "../http-adapter";

/** Browser side of the plan file source: reads the same-origin /api/plan route. GET only. */
export function createPlanFileClient(fetchFn: typeof fetch = (...a) => fetch(...a), url = "/api/plan"): PlanSource {
  async function bundle() {
    const res = await fetchFn(url, { method: "GET", headers: { Accept: "application/json" } });
    const body = (await res.json().catch(() => undefined)) as { error?: { code?: string; message?: string; issues?: string[] } } | undefined;
    if (res.status === 404 && body?.error?.code === "NO_PLAN") return null;
    if (!res.ok) {
      throw new AdapterError("shape", body?.error?.message ?? `Plan source returned HTTP ${res.status}`, {
        status: res.status,
        endpoint: url,
        issues: body?.error?.issues ?? [],
      });
    }
    try {
      return parsePlanBundle(body);
    } catch (e) {
      if (e instanceof ValidationError) throw new AdapterError("shape", "The plan data is invalid", { endpoint: url, issues: e.issues });
      throw e;
    }
  }
  return {
    getPlanDocument: async () => (await bundle())?.plan ?? null,
    getProgressRecords: async () => (await bundle())?.progress ?? [],
  };
}