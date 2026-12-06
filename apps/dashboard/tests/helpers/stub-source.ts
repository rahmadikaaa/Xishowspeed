import { AdapterError } from "@/data/errors";
import type { ReadPort } from "@/data/ports";

const notFound = (what: string) =>
  new AdapterError("api", `${what} not found`, {
    status: 404,
    api: { code: "NOT_FOUND", message: `${what} not found`, correlation_id: "c-1" },
  });

/** Minimal in-memory ReadPort for tests. Data here is test input, not product fixtures. */
export function stubSource(overrides: Partial<ReadPort> = {}): ReadPort {
  const base: ReadPort = {
    id: "mock",
    capabilities: {
      listTasks: false, listWorkflows: false, queryEvents: false,
      planData: false, creativeGraph: false, artifactRead: false,
    },
    health: async () => ({ status: "ok", service: "stub", version: "0" }),
    listAgents: async () => [{ id: "a1", name: "A", description: "", capabilities: [], allowed_tool_ids: [], status: "active", provenance: "mock" }],
    listSkills: async () => [],
    listTools: async () => [],
    getTask: async (id) => {
      if (id !== "t1") throw notFound("task");
      return { task_id: "t1", objective: "o", status: "pending", created_at: "2026-01-01T00:00:00Z", provenance: "mock" };
    },
    getTaskExecutions: async () => [],
    getWorkflow: async (id) => {
      if (id !== "w1") throw notFound("workflow");
      return { workflow_id: "w1", task_id: "t1", plan_version: 1, status: "approved", steps: [], provenance: "mock" };
    },
    getExecution: async (id) => {
      if (id !== "e1") throw notFound("execution");
      return { execution_id: "e1", task_id: "t1", agent_id: "a1", status: "completed", attempt: 1, loaded_skills: [], provenance: "mock" };
    },
  };
  return { ...base, ...overrides };
}
