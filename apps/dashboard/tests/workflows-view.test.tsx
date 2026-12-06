import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { stubSource } from "./helpers/stub-source";
import { renderWith } from "./helpers/render";
import { WorkflowsView } from "@/features/workflows/WorkflowsView";
import type { Workflow, WorkflowStep } from "@/model/runtime";

const step = (id: string, sequence: number): WorkflowStep => ({
  step_id: id, name: `name-${id}`, objective: "o", sequence, depends_on: [], agent_id: "a1", skill_ids: [], status: "pending", provenance: "runtime",
});
const wf = (o: Partial<Workflow> = {}): Workflow => ({
  workflow_id: "w1", task_id: "t1", plan_version: 1, status: "approved", steps: [], provenance: "runtime", ...o,
});
const caps = { listTasks: false, listWorkflows: true, queryEvents: false, planData: false, creativeGraph: false, artifactRead: false };

const v1 = wf({ workflow_id: "w1", plan_version: 1, status: "rejected", rejected_at: "2026-01-02T00:00:00Z", rejected_by: "bob" });
const v2 = wf({ workflow_id: "w2", plan_version: 2, status: "approved" });
const versions = [v2, v1];
const source = (extra = {}) =>
  stubSource({
    capabilities: caps,
    listWorkflows: async () => versions,
    getWorkflow: async (id) => versions.find((v) => v.workflow_id === id)!,
    ...extra,
  });

describe("T-11 Workflows view", () => {
  it("orders steps by sequence", async () => {
    const w = wf({ steps: [step("s3", 3), step("s1", 1), step("s2", 2)] });
    renderWith(<WorkflowsView workflowId="w1" />, source({ getWorkflow: async () => w }));
    await screen.findByTestId("workflow-detail");
    const ids = screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[1].textContent);
    expect(ids).toEqual(["s1", "s2", "s3"]);
  });

  it("FR-DB-TSK-002.3 a rejected version is still viewable", async () => {
    renderWith(<WorkflowsView workflowId="w1" />, source());
    const detail = await screen.findByTestId("workflow-detail");
    expect(detail).toHaveTextContent("rejected");
    expect(detail).toHaveTextContent("2026-01-02T00:00:00Z by bob");
    const list = await screen.findByRole("list", { name: "Plan versions" });
    expect(within(list).getByRole("link", { name: /v1/ })).toHaveAttribute("href", "/workflows/w1");
  });

  it("selects between two versions", async () => {
    const first = renderWith(<WorkflowsView workflowId="w1" />, source());
    let list = await screen.findByRole("list", { name: "Plan versions" });
    const links = within(list).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/workflows/w1", "/workflows/w2"]);
    expect(links[0]).toHaveAttribute("aria-current", "true");
    expect(links[1]).not.toHaveAttribute("aria-current");
    first.unmount();

    renderWith(<WorkflowsView workflowId="w2" />, source());
    list = await screen.findByRole("list", { name: "Plan versions" });
    const sel = within(list).getAllByRole("link");
    expect(sel[1]).toHaveAttribute("aria-current", "true");
    expect(sel[0]).not.toHaveAttribute("aria-current");
  });

  it("FR-DB-TSK-002 omits approval fields when absent", async () => {
    const w = wf({ workflow_id: "w1", status: "pending_approval" });
    renderWith(<WorkflowsView workflowId="w1" />, source({ getWorkflow: async () => w, listWorkflows: async () => [w] }));
    const detail = await screen.findByTestId("workflow-detail");
    expect(detail).not.toHaveTextContent("Approved");
    expect(detail).not.toHaveTextContent("Rejected");
    expect(detail).not.toHaveTextContent("by unavailable");
  });
});
