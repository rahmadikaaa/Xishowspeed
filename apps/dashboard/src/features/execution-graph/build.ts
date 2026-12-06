import type { GraphDocument } from "@/model/graph";
import type { Workflow, WorkflowStep } from "@/model/runtime";

/** One node per step, one edge per depends_on entry, directed dependency -> dependent (FR-DB-EXG-001.1). */
export function buildExecutionGraph(wf: Workflow): GraphDocument {
  return {
    id: `execution:${wf.workflow_id}`,
    kind: "execution-dependency",
    title: `Workflow ${wf.workflow_id} (plan v${wf.plan_version})`,
    provenance: wf.provenance ?? "runtime",
    constraints: { acyclic: true },
    nodes: wf.steps.map((s) => ({
      id: s.step_id,
      label: s.name,
      node_type: "workflow_step",
      status: s.status,
      sort_key: s.sequence,
      attributes: { sequence: s.sequence, agent_id: s.agent_id, skill_ids: s.skill_ids.join(", ") },
    })),
    edges: wf.steps.flatMap((s) => s.depends_on.map((d) => ({ id: `${d}->${s.step_id}`, from: d, to: s.step_id, relation: "depends_on" }))),
  };
}

export type DisplayState = "blocked" | "waiting" | "normal";
export interface StepClass { state: DisplayState; reasons: { id: string; status: string }[] }

const TERMINAL = new Set(["completed", "failed", "skipped", "cancelled"]);
const FAILED_LIKE = new Set(["failed", "skipped", "cancelled"]);

/**
 * Display-only classification (OD-DB-12): never sent to the Core. A non-pending step is normal.
 * A pending step with a failed, skipped or cancelled direct dependency is blocked. Otherwise a pending
 * step with a non-terminal dependency is waiting.
 */
export function classifyStep(step: WorkflowStep, stepsById: Map<string, WorkflowStep>): StepClass {
  if (step.status !== "pending") return { state: "normal", reasons: [] };
  const deps = step.depends_on.map((id) => ({ id, status: stepsById.get(id)?.status })).filter((d): d is { id: string; status: string } => !!d.status);
  const failed = deps.filter((d) => FAILED_LIKE.has(d.status));
  if (failed.length) return { state: "blocked", reasons: failed };
  const open = deps.filter((d) => !TERMINAL.has(d.status));
  if (open.length) return { state: "waiting", reasons: open };
  return { state: "normal", reasons: [] };
}

export function classifyAll(wf: Workflow): Map<string, StepClass> {
  const byId = new Map(wf.steps.map((s) => [s.step_id, s]));
  return new Map(wf.steps.map((s) => [s.step_id, classifyStep(s, byId)]));
}