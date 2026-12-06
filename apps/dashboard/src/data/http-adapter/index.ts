import { parseAgent, parseApiError, parseExecution, parseHealth, parseSkill, parseTask, parseTool, parseWorkflow } from "@/model/runtime";
import { ValidationError } from "@/model/validate";
import type { PlanDocument, ProgressRecord } from "@/model/plan";
import { AdapterError } from "../errors";
import type { ReadPort } from "../ports";

/** Optional plan source composed into the runtime source (OD-DB-03). It never talks to the Core. */
export interface PlanSource {
  getPlanDocument(): Promise<PlanDocument | null>;
  getProgressRecords(): Promise<ProgressRecord[]>;
}

export interface HttpAdapterOptions {
  baseUrl: string;
  fetchFn?: typeof fetch;
  plan?: PlanSource;
}

/**
 * Runtime adapter. GET only (FR-DB-INT-001): the single `request` helper hard-codes the method, and the
 * target host must equal the configured host. Responses are validated at this boundary (FR-DB-INT-002).
 */
export function createHttpAdapter({ baseUrl, fetchFn, plan }: HttpAdapterOptions): ReadPort {
  const base = new URL(baseUrl.endsWith("/") ? baseUrl : baseUrl + "/");
  const doFetch = fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function request(path: string): Promise<unknown> {
    const url = new URL(path.replace(/^\//, ""), base);
    if (url.host !== base.host) throw new AdapterError("config", `Refusing request to ${url.host}`, { endpoint: path });
    let res: Response;
    try {
      res = await doFetch(url.toString(), { method: "GET", headers: { Accept: "application/json" } });
    } catch {
      throw new AdapterError("network", "Core not reachable", { endpoint: path });
    }
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    if (!res.ok) {
      try {
        const env = (body as { error?: unknown } | undefined)?.error;
        const api = parseApiError(env);
        throw new AdapterError("api", api.message, { status: res.status, api, endpoint: path });
      } catch (e) {
        if (e instanceof AdapterError) throw e;
        throw new AdapterError("api", `Core returned HTTP ${res.status}`, {
          status: res.status,
          endpoint: path,
          api: { code: "UNKNOWN", message: `HTTP ${res.status} without an error envelope`, correlation_id: "" },
        });
      }
    }
    return body;
  }

  async function one<T>(path: string, parse: (raw: unknown) => T): Promise<T & { provenance: "runtime" }> {
    const raw = await request(path);
    try {
      return { ...parse(raw), provenance: "runtime" };
    } catch (e) {
      if (e instanceof ValidationError) throw new AdapterError("shape", `Unexpected response from ${path}: ${e.issues[0]}`, { endpoint: path, issues: e.issues });
      throw e;
    }
  }

  // The contract does not fix the list envelope: accept a bare array or an object holding one.
  async function many<T>(path: string, parse: (raw: unknown) => T, keys: string[]): Promise<(T & { provenance: "runtime" })[]> {
    const raw = await request(path);
    let arr: unknown = raw;
    if (!Array.isArray(raw) && raw && typeof raw === "object") {
      const o = raw as Record<string, unknown>;
      arr = ["items", ...keys].map((k) => o[k]).find(Array.isArray);
    }
    if (!Array.isArray(arr)) throw new AdapterError("shape", `Unexpected response from ${path}: expected a list`, { endpoint: path, issues: ["(root): expected array"] });
    return arr.map((item, i) => {
      try {
        return { ...parse(item), provenance: "runtime" as const };
      } catch (e) {
        if (e instanceof ValidationError) throw new AdapterError("shape", `Unexpected response from ${path}[${i}]: ${e.issues[0]}`, { endpoint: path, issues: e.issues.map((x) => `[${i}].${x}`) });
        throw e;
      }
    });
  }

  const id = encodeURIComponent;
  const port: ReadPort = {
    id: "runtime",
    // G-01, G-02, G-03, G-06 are Core gaps: false until the Core owner closes them. Plan data depends on OD-DB-03.
    capabilities: { listTasks: false, listWorkflows: false, queryEvents: false, planData: !!plan, creativeGraph: false, artifactRead: false },
    health: () => one("/health", parseHealth),
    listAgents: () => many("/agents", parseAgent, ["agents"]),
    listSkills: () => many("/skills", parseSkill, ["skills"]),
    listTools: () => many("/tools", parseTool, ["tools"]),
    getTask: (t) => one(`/tasks/${id(t)}`, parseTask),
    getTaskExecutions: (t) => many(`/tasks/${id(t)}/executions`, parseExecution, ["executions"]),
    getWorkflow: (w) => one(`/workflows/${id(w)}`, parseWorkflow),
    getExecution: (e) => one(`/executions/${id(e)}`, parseExecution),
  };
  if (plan) {
    port.getPlanDocument = () => plan.getPlanDocument();
    port.getProgressRecords = () => plan.getProgressRecords();
  }
  return port;
}