// Recorded samples shaped exactly like api/API-CONTRACT.md examples. Test input only.
export const BASE = "http://localhost:8000/api/v1";

export const samples: Record<string, unknown> = {
  "/health": { status: "ok", service: "agent-harness-core", version: "0.1.0" },
  "/agents": [{ id: "mock-research-agent", name: "Research", description: "d", capabilities: ["research"], allowed_tool_ids: [], status: "active" }],
  "/skills": [{ id: "research-basics", name: "Basics", description: "d", version: "1.0.0", status: "active" }],
  "/tools": [{ id: "web-lookup", name: "Lookup", description: "d", input_schema: {}, output_schema: {}, permission_policy_ref: "p", status: "active" }],
  "/tasks/t-1": { task_id: "t-1", objective: "Prepare a structured research summary", status: "pending", created_at: "2026-01-01T00:00:00Z" },
  "/tasks/t-1/executions": [{ execution_id: "e-1", task_id: "t-1", agent_id: "mock-research-agent", status: "completed", attempt: 1, started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-01T00:01:00Z", loaded_skills: [{ skill_id: "research-basics", skill_version: "1.0.0" }] }],
  "/workflows/w-1": {
    workflow_id: "w-1", task_id: "t-1", plan_version: 1, status: "awaiting_approval",
    steps: [{ step_id: "s-1", name: "Research", objective: "Collect relevant information", sequence: 1, depends_on: [], agent_id: "mock-research-agent", skill_ids: ["research-basics"], status: "pending" }],
  },
  "/executions/e-1": { execution_id: "e-1", task_id: "t-1", agent_id: "mock-research-agent", status: "completed", attempt: 1, loaded_skills: [] },
};

export const notFoundEnvelope = { error: { code: "NOT_FOUND", message: "Task does not exist.", correlation_id: "c-123" } };

export interface Call { url: string; method?: string }

/** Fake `fetch` over the samples. Records every call so tests can assert GET-only and host-only. */
export function fakeFetch(calls: Call[] = [], extra: Record<string, unknown> = {}) {
  const table = { ...samples, ...extra };
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method });
    const path = url.replace(BASE, "");
    if (path in table) return new Response(JSON.stringify(table[path]), { status: 200, headers: { "content-type": "application/json" } });
    return new Response(JSON.stringify(notFoundEnvelope), { status: 404 });
  }) as typeof fetch;
  return fn;
}