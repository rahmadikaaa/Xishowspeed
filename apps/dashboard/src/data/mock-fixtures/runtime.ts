// FICTIONAL MOCK DATA. See registries.ts.
const P = { provenance: "mock" } as const;
export const TASK_ID = "task-sample-1";
export const WORKFLOW_V1 = "wf-sample-v1";
export const WORKFLOW_V2 = "wf-sample-v2";

export const tasks = [
  { task_id: TASK_ID, objective: "Prepare a fictional sample summary", status: "running", created_at: "2026-01-05T08:00:00Z", updated_at: "2026-01-12T09:30:00Z", active_workflow_ref: WORKFLOW_V2, ...P },
  { task_id: "task-sample-2", objective: "A second fictional task with no workflow", status: "pending", created_at: "2026-01-06T08:00:00Z", ...P },
];

const step = (step_id: string, name: string, sequence: number, depends_on: string[], status: string, agent_id = "agent-alpha", skill_ids = ["skill-gather"]) =>
  ({ step_id, name, objective: `Fictional objective for ${name}`, sequence, depends_on, agent_id, skill_ids, status, ...P });

export const workflows = [
  {
    workflow_id: WORKFLOW_V1, task_id: TASK_ID, plan_version: 1, status: "rejected",
    rejected_at: "2026-01-05T09:00:00Z", rejected_by: "mock-operator",
    steps: [step("st-v1-a", "Gather (v1)", 1, [], "pending"), step("st-v1-b", "Draft (v1)", 2, ["st-v1-a"], "pending", "agent-alpha", ["skill-draft"])],
    ...P,
  },
  {
    workflow_id: WORKFLOW_V2, task_id: TASK_ID, plan_version: 2, status: "running",
    approved_at: "2026-01-05T10:00:00Z", approved_by: "mock-operator",
    // Diamond (a -> b,c -> d), a failed step (c) that blocks d, a waiting chain (e, g), a running step (f).
    steps: [
      step("st-a", "Gather inputs", 1, [], "completed"),
      step("st-b", "Draft left", 2, ["st-a"], "completed", "agent-alpha", ["skill-draft"]),
      step("st-c", "Draft right", 3, ["st-a"], "failed", "agent-alpha", ["skill-draft"]),
      step("st-d", "Merge drafts", 4, ["st-b", "st-c"], "pending", "agent-beta", []),
      step("st-e", "Publish", 5, ["st-d"], "pending", "agent-gamma", ["skill-publish"]),
      step("st-f", "Archive", 6, ["st-a"], "running"),
      step("st-g", "Notify", 7, ["st-a", "st-f"], "pending", "agent-beta", []),
      step("st-h", "Clean up", 8, ["st-a"], "pending", "agent-beta", []),
    ],
    ...P,
  },
];

const ex = (execution_id: string, workflow_step_id: string | undefined, status: string, attempt: number, started_at?: string, completed_at?: string, extra: Record<string, unknown> = {}) => ({
  execution_id, task_id: TASK_ID, workflow_step_id, agent_id: "agent-alpha", status, attempt, started_at, completed_at,
  loaded_skills: [{ skill_id: "skill-gather", skill_version: "1.0.0" }], ...extra, ...P,
});

export const executions = [
  ex("ex-st-a-1", "st-a", "completed", 1, "2026-01-05T10:05:00Z", "2026-01-05T10:20:00Z"),
  ex("ex-st-b-1", "st-b", "completed", 1, "2026-01-05T10:21:00Z", "2026-01-05T10:40:00Z", { loaded_skills: [{ skill_id: "skill-draft", skill_version: "2.1.0" }] }),
  ex("ex-st-c-1", "st-c", "failed", 1, "2026-01-05T10:21:00Z", "2026-01-05T10:30:00Z", { error_code: "TOOL_TIMEOUT", error_message: "Fictional lookup tool timed out." }),
  ex("ex-st-c-2", "st-c", "failed", 2, "2026-01-05T10:41:00Z", "2026-01-05T10:50:00Z", { error_code: "TOOL_TIMEOUT", error_message: "Fictional lookup tool timed out again." }),
  ex("ex-st-f-1", "st-f", "running", 1, "2026-01-12T09:00:00Z", undefined),
  // Executions used as plan evidence (see plan.ts)
  ex("ex-sample-pt1", undefined, "completed", 1, "2026-01-05T08:00:00Z", "2026-01-07T08:00:00Z"),
  ex("ex-sample-pt5", undefined, "completed", 1, "2026-01-09T09:00:00Z", "2026-01-13T09:00:00Z"),
  ex("ex-sample-pt6", undefined, "running", 1, "2026-01-12T09:00:00Z", undefined),
  ex("ex-sample-pt8", undefined, "failed", 1, "2026-01-10T09:00:00Z", "2026-01-10T10:00:00Z", { error_code: "SAMPLE_FAILURE", error_message: "Fictional failure." }),
];
