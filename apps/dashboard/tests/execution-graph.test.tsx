import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildExecutionGraph, classifyStep } from "@/features/execution-graph/build";
import { ExecutionGraphView } from "@/features/execution-graph/ExecutionGraphView";
import type { Execution, Workflow, WorkflowStep } from "@/model/runtime";
import { renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

const step = (id: string, status: string, depends_on: string[] = [], sequence = 1, o: Partial<WorkflowStep> = {}): WorkflowStep => ({
  step_id: id, name: `name-${id}`, objective: `objective-${id}`, sequence, depends_on,
  agent_id: "agent-1", skill_ids: ["sk-a", "sk-b"], status, provenance: "runtime", ...o,
} as WorkflowStep);
const wf = (steps: WorkflowStep[]): Workflow => ({
  workflow_id: "w1", task_id: "t1", plan_version: 1, status: "approved", steps, provenance: "runtime",
});
const byId = (steps: WorkflowStep[]) => new Map(steps.map((s) => [s.step_id, s]));

describe("T-22 buildExecutionGraph (FR-DB-EXG-001.1)", () => {
  it("creates one node per step and edges directed dependency -> dependent", () => {
    const steps = [step("a", "completed"), step("b", "pending", ["a"], 2), step("c", "pending", ["a", "b"], 3)];
    const doc = buildExecutionGraph(wf(steps));
    expect(doc.nodes.map((n) => n.id)).toEqual(["a", "b", "c"]);
    expect(doc.edges.map((e) => [e.from, e.to])).toEqual([["a", "b"], ["a", "c"], ["b", "c"]]);
    expect(doc.edges.some((e) => e.from === "b" && e.to === "a")).toBe(false);
  });
});

describe("T-22 classifyStep (OD-DB-12)", () => {
  it.each(["failed", "skipped", "cancelled"])("pending step with a %s dependency is blocked", (st) => {
    const s = [step("a", st), step("b", "pending", ["a"])];
    expect(classifyStep(s[1], byId(s))).toEqual({ state: "blocked", reasons: [{ id: "a", status: st }] });
  });
  it("pending step with a running dependency is waiting", () => {
    const s = [step("a", "running"), step("b", "pending", ["a"])];
    expect(classifyStep(s[1], byId(s))).toEqual({ state: "waiting", reasons: [{ id: "a", status: "running" }] });
  });
  it("blocked wins over waiting", () => {
    const s = [step("a", "running"), step("f", "failed"), step("b", "pending", ["a", "f"])];
    expect(classifyStep(s[2], byId(s)).state).toBe("blocked");
  });
  it("pending step whose dependencies are all completed is normal", () => {
    const s = [step("a", "completed"), step("b", "pending", ["a"])];
    expect(classifyStep(s[1], byId(s))).toEqual({ state: "normal", reasons: [] });
  });
  it("a non-pending step is normal even with a failed dependency", () => {
    const s = [step("a", "failed"), step("b", "running", ["a"])];
    expect(classifyStep(s[1], byId(s))).toEqual({ state: "normal", reasons: [] });
  });
});

const exec = (o: Partial<Execution> = {}): Execution => ({
  execution_id: "e1", task_id: "t1", workflow_step_id: "s2", agent_id: "agent-1", status: "failed", attempt: 1,
  loaded_skills: [], provenance: "runtime", ...o,
} as Execution);

const steps = [
  step("s1", "completed", [], 1),
  step("s2", "running", ["s1"], 2),
  step("s3", "failed", ["s1"], 3),
  step("s4", "pending", ["s3"], 4),
  step("s5", "pending", ["s2"], 5),
];
const render = (extra = {}) =>
  renderWith(<ExecutionGraphView workflowId="w1" />, stubSource({ getWorkflow: async () => wf(steps), listWorkflows: async () => [wf(steps)], ...extra }));
const select = async (id: string) => {
  await screen.findByRole("complementary", { name: "Inspector" });
  fireEvent.click(await waitNode(id));
  return screen.findByTestId("step-inspector");
};
const waitNode = async (id: string) => {
  await screen.findByRole("complementary", { name: "Inspector" });
  return document.querySelector(`[data-node="${id}"]`)!;
};

describe("T-22 ExecutionGraphView (FR-DB-EXG-003, NFR-DB-005/006)", () => {
  it("FR-DB-EXG-003.1/.2 shows every inspector field and lists upstream and downstream", async () => {
    render();
    const ins = await select("s2");
    for (const t of ["s2", "name-s2", "objective-s2", "running", "2", "agent-1", "sk-a, sk-b"]) {
      expect(ins).toHaveTextContent(t);
    }
    expect(ins.querySelector("dt")).not.toBeNull();
    const text = ins.textContent!;
    for (const label of ["Step id", "Objective", "Status", "Sequence", "Agent", "Skills", "Upstream", "Downstream"]) {
      expect(text).toContain(label);
    }
    expect(within(ins).getByRole("button", { name: "name-s1" })).toBeTruthy();
    expect(within(ins).getByRole("button", { name: "name-s5" })).toBeTruthy();
  });

  it("FR-DB-EXG-003.2 selecting an upstream entry navigates to that node", async () => {
    render();
    const ins = await select("s2");
    fireEvent.click(within(ins).getByRole("button", { name: "name-s1" }));
    const next = await screen.findByRole("heading", { name: "name-s1", level: 2 });
    expect(next).toBeTruthy();
    expect(screen.getByTestId("step-inspector")).toHaveTextContent("objective-s1");
  });

  it("FR-DB-EXG-003.3 shows 'executions unavailable' when executions cannot be loaded", async () => {
    render({ getTaskExecutions: async () => { throw new Error("boom"); } });
    const ins = await select("s2");
    expect(await within(ins).findByTestId("unavailable")).toHaveTextContent("Executions not available from the current source");
  });

  it("FR-DB-EXG-002.3 blocked reason names the failed dependency; waiting names the open one", async () => {
    render();
    let ins = await select("s4");
    expect(within(ins).getByTestId("state-reason")).toHaveTextContent("Blocked by s3 (failed)");
    fireEvent.click(await waitNode("s5"));
    ins = await screen.findByTestId("step-inspector");
    expect(within(ins).getByTestId("state-reason")).toHaveTextContent("Waiting for s2 (running)");
  });

  it("NFR-DB-005.2 state is conveyed by text, not color alone", async () => {
    render();
    const ins = await select("s4");
    const badge = ins.querySelector('[data-status="blocked"]')!;
    expect(badge.textContent).toContain("blocked");
    expect(badge.querySelector('[aria-hidden="true"]')!.textContent).toBeTruthy();
    expect(document.querySelector('[data-node="s4"]')!.getAttribute("aria-label")).toContain("pending · blocked");
  });

  it("NFR-DB-006 error text containing markup is shown as text", async () => {
    const bad = "<img src=x onerror=alert(1)>";
    const e = exec({ error_code: "E_BAD", error_message: bad });
    const { container } = render({ getTaskExecutions: async () => [e], getExecution: async () => e });
    const ins = await select("s2");
    expect(await within(ins).findByText(`E_BAD: ${bad}`)).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
});
