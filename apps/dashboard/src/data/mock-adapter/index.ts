import { parseGraphDocument } from "@/model/graph";
import { parsePlanDocument, parseProgressRecord } from "@/model/plan";
import { parseAgent, parseExecution, parseSkill, parseTask, parseTool, parseWorkflow } from "@/model/runtime";
import { AdapterError } from "../errors";
import { agents, skills, tools } from "../mock-fixtures/registries";
import { executions, tasks, workflows } from "../mock-fixtures/runtime";
import { plan, progress } from "../mock-fixtures/plan";
import { creativeFlow, supplyChain } from "../mock-fixtures/graphs";
import type { ReadPort } from "../ports";

// The ONLY module allowed to import mock-fixtures (static check). Fixtures run through the same validators as
// runtime data, so a malformed fixture fails loudly. Every record is returned with provenance "mock".

const notFound = (what: string, id: string) =>
  new AdapterError("api", `${what} ${id} not found (mock)`, {
    status: 404,
    api: { code: "NOT_FOUND", message: `${what} ${id} not found`, correlation_id: "mock-correlation-id" },
  });

export function createMockAdapter(): ReadPort {
  const A = agents.map(parseAgent);
  const S = skills.map(parseSkill);
  const T = tools.map(parseTool);
  const tk = tasks.map(parseTask);
  const wf = workflows.map(parseWorkflow);
  const ex = executions.map(parseExecution);
  const find = <X,>(list: X[], pred: (x: X) => boolean, what: string, id: string) => {
    const hit = list.find(pred);
    if (!hit) throw notFound(what, id);
    return structuredClone(hit);
  };
  return {
    id: "mock",
    capabilities: { listTasks: true, listWorkflows: true, queryEvents: false, planData: true, creativeGraph: true, artifactRead: false },
    health: async () => ({ status: "ok", service: "mock-core", version: "0.0.0-mock", provenance: "mock" }),
    listAgents: async () => structuredClone(A),
    listSkills: async () => structuredClone(S),
    listTools: async () => structuredClone(T),
    getTask: async (id) => find(tk, (t) => t.task_id === id, "task", id),
    getTaskExecutions: async (id) => {
      find(tk, (t) => t.task_id === id, "task", id);
      return structuredClone(ex.filter((e) => e.task_id === id));
    },
    getWorkflow: async (id) => find(wf, (w) => w.workflow_id === id, "workflow", id),
    getExecution: async (id) => find(ex, (e) => e.execution_id === id, "execution", id),
    listTasks: async () => structuredClone(tk),
    listWorkflows: async (taskId) => structuredClone(wf.filter((w) => !taskId || w.task_id === taskId)),
    getPlanDocument: async () => parsePlanDocument(structuredClone(plan)),
    getProgressRecords: async () => progress.map((p) => parseProgressRecord(structuredClone(p))),
    listCreativeGraphs: async () => [creativeFlow, supplyChain].map((g) => parseGraphDocument(structuredClone(g))),
  };
}
