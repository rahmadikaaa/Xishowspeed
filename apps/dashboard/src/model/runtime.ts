import { PROVENANCES, type Provenance } from "./common";
import { parseWith, Reader } from "./validate";

export interface Tagged {
  provenance?: Provenance;
}

// Runtime DTOs mirror api/API-CONTRACT.md. Fields the contract does not guarantee are optional.
// Every runtime DTO carries provenance, set by the adapter ("runtime" or "mock").

export interface Health extends Tagged {
  status: string;
  service: string;
  version: string;
}
export interface Agent extends Tagged {
  id: string;
  name: string;
  description: string;
  capabilities: string[];
  configuration_ref?: string;
  allowed_tool_ids: string[];
  status: string;
}
export interface Skill extends Tagged {
  id: string;
  name: string;
  description: string;
  version: string;
  status: string;
  input_schema?: unknown;
  output_schema?: unknown;
}
export interface Tool extends Tagged {
  id: string;
  name: string;
  description: string;
  input_schema?: unknown;
  output_schema?: unknown;
  permission_policy_ref?: string;
  status: string;
}
export interface Task extends Tagged {
  task_id: string;
  objective: string;
  status: string;
  created_at: string;
  updated_at?: string;
  active_workflow_ref?: string;
}
export interface WorkflowStep extends Tagged {
  step_id: string;
  name: string;
  objective: string;
  sequence: number;
  depends_on: string[];
  agent_id: string;
  skill_ids: string[];
  status: string;
}
export interface Workflow extends Tagged {
  workflow_id: string;
  task_id: string;
  plan_version: number;
  status: string;
  approved_at?: string;
  approved_by?: string;
  rejected_at?: string;
  rejected_by?: string;
  steps: WorkflowStep[];
}
export interface Execution extends Tagged {
  execution_id: string;
  task_id: string;
  workflow_step_id?: string;
  agent_id: string;
  status: string;
  attempt: number;
  started_at?: string;
  completed_at?: string;
  result_ref?: string;
  error_code?: string;
  error_message?: string;
  loaded_skills: { skill_id: string; skill_version: string }[];
}
export interface ApiErrorBody {
  code: string;
  message: string;
  correlation_id: string;
}

const optRaw = (r: Reader, f: string) => (r.has(f) ? r.get(f) : undefined);

export const readHealth = (r: Reader): Health => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  status: r.str("status"),
  service: r.str("service"),
  version: r.str("version"),
});
export const readAgent = (r: Reader): Agent => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  id: r.str("id"),
  name: r.str("name"),
  description: r.optStr("description") ?? "",
  capabilities: r.strArray("capabilities", false),
  configuration_ref: r.optStr("configuration_ref"),
  allowed_tool_ids: r.strArray("allowed_tool_ids", false),
  status: r.str("status"),
});
export const readSkill = (r: Reader): Skill => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  id: r.str("id"),
  name: r.str("name"),
  description: r.optStr("description") ?? "",
  version: r.str("version"),
  status: r.str("status"),
  input_schema: optRaw(r, "input_schema"),
  output_schema: optRaw(r, "output_schema"),
});
export const readTool = (r: Reader): Tool => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  id: r.str("id"),
  name: r.str("name"),
  description: r.optStr("description") ?? "",
  input_schema: optRaw(r, "input_schema"),
  output_schema: optRaw(r, "output_schema"),
  permission_policy_ref: r.optStr("permission_policy_ref"),
  status: r.str("status"),
});
export const readTask = (r: Reader): Task => {
  // The contract names "the active workflow reference" without a shape: accept a string id or an object holding one.
  let active: string | undefined;
  const raw = r.get("active_workflow_ref");
  if (typeof raw === "string") active = raw;
  else if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const id = o.workflow_id ?? o.entity_id ?? o.id;
    if (typeof id === "string") active = id;
    else r.issues.push("active_workflow_ref: expected id string or object with workflow_id");
  }
  return {
    provenance: r.optOneOf("provenance", PROVENANCES),
    task_id: r.str("task_id"),
    objective: r.str("objective"),
    status: r.str("status"),
    created_at: r.str("created_at"),
    updated_at: r.optStr("updated_at"),
    active_workflow_ref: active,
  };
};
export const readStep = (r: Reader): WorkflowStep => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  step_id: r.str("step_id"),
  name: r.str("name"),
  objective: r.optStr("objective") ?? "",
  sequence: r.num("sequence"),
  depends_on: r.strArray("depends_on"),
  agent_id: r.str("agent_id"),
  skill_ids: r.strArray("skill_ids", false),
  status: r.str("status"),
});
export const readWorkflow = (r: Reader): Workflow => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  workflow_id: r.str("workflow_id"),
  task_id: r.str("task_id"),
  plan_version: r.num("plan_version"),
  status: r.str("status"),
  approved_at: r.optStr("approved_at"),
  approved_by: r.optStr("approved_by"),
  rejected_at: r.optStr("rejected_at"),
  rejected_by: r.optStr("rejected_by"),
  steps: r.list("steps", readStep),
});
export const readExecution = (r: Reader): Execution => ({
  provenance: r.optOneOf("provenance", PROVENANCES),
  execution_id: r.str("execution_id"),
  task_id: r.str("task_id"),
  workflow_step_id: r.optStr("workflow_step_id"),
  agent_id: r.str("agent_id"),
  status: r.str("status"),
  attempt: r.optNum("attempt") ?? 1,
  started_at: r.optStr("started_at"),
  completed_at: r.optStr("completed_at"),
  result_ref: r.optStr("result_ref"),
  error_code: r.optStr("error_code"),
  error_message: r.optStr("error_message"),
  loaded_skills: r.list(
    "loaded_skills",
    (s) => ({ skill_id: s.str("skill_id"), skill_version: s.str("skill_version") }),
    false,
  ),
});
export const readApiError = (r: Reader): ApiErrorBody => ({
  code: r.str("code"),
  message: r.str("message"),
  correlation_id: r.optStr("correlation_id") ?? "",
});

export const parseHealth = (raw: unknown) => parseWith(raw, readHealth, "health");
export const parseAgent = (raw: unknown) => parseWith(raw, readAgent, "agent");
export const parseSkill = (raw: unknown) => parseWith(raw, readSkill, "skill");
export const parseTool = (raw: unknown) => parseWith(raw, readTool, "tool");
export const parseTask = (raw: unknown) => parseWith(raw, readTask, "task");
export const parseWorkflow = (raw: unknown) => parseWith(raw, readWorkflow, "workflow");
export const parseExecution = (raw: unknown) => parseWith(raw, readExecution, "execution");
export const parseApiError = (raw: unknown) => parseWith(raw, readApiError, "error");

