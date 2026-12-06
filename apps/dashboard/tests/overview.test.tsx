import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdapterError } from "@/data/errors";
import { OverviewView } from "@/features/overview/OverviewView";
import type { Agent, Skill, Tool } from "@/model/runtime";
import { doc, item, rec, sched, task, verified } from "./helpers/plan-builders";
import { renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

const agent = (id: string): Agent => ({ id, name: id, description: "", capabilities: [], allowed_tool_ids: [], status: "active", provenance: "runtime" });
const skill = (id: string): Skill => ({ id, name: id, description: "", version: "1", status: "active", provenance: "runtime" });
const tool = (id: string): Tool => ({ id, name: id, description: "", status: "active", provenance: "runtime" });
const card = (title: string) => within(screen.getByRole("heading", { name: title }).parentElement!);

describe("FR-DB-TSK-003 Overview", () => {
  it("FR-DB-TSK-003 Core reachable shows health and registry counts", async () => {
    renderWith(<OverviewView />, stubSource({
      health: async () => ({ status: "ok", service: "core", version: "1.2" }),
      listAgents: async () => [agent("a1"), agent("a2")],
      listSkills: async () => [skill("s1")],
      listTools: async () => [tool("t1"), tool("t2"), tool("t3")],
    }));
    await waitFor(() => expect(card("Core health").getByText(/core 1\.2/)).toBeInTheDocument());
    await waitFor(() => expect(card("Agents").getByText("2")).toBeInTheDocument());
    expect(card("Skills").getByText("1")).toBeInTheDocument();
    expect(card("Tools").getByText("3")).toBeInTheDocument();
    expect(screen.queryByTestId("core-unreachable")).toBeNull();
  });

  it("FR-DB-NAV-002 Core unreachable shows an error and no substituted mock data", async () => {
    const down = async () => { throw new AdapterError("network", "fetch failed"); };
    renderWith(<OverviewView />, stubSource({ health: down, listAgents: down, listSkills: down, listTools: down }));
    expect(await screen.findByTestId("core-unreachable")).toHaveTextContent("No mock data is substituted");
    expect(card("Core health").getByText("Core not reachable")).toBeInTheDocument();
    await waitFor(() => expect(card("Agents").getAllByText("Core not reachable").length).toBeGreaterThan(0));
    expect(screen.queryByText("a1")).toBeNull();
    expect(card("Agents").queryByText(/^\d+$/)).toBeNull();
  });

  it("FR-DB-TSK-003 task and workflow counts say 'not available' without listing capability", async () => {
    renderWith(<OverviewView />, stubSource());
    await waitFor(() => expect(card("Agents").getByText("1")).toBeInTheDocument());
    expect(card("Tasks by status").getByTestId("unavailable")).toHaveTextContent("not available");
    expect(card("Workflows by status").getByTestId("unavailable")).toHaveTextContent("not available");
  });

  it("FR-DB-TSK-003 task and workflow counts grouped by status when listing exists", async () => {
    const base = stubSource();
    renderWith(<OverviewView />, stubSource({
      capabilities: { ...base.capabilities, listTasks: true, listWorkflows: true },
      listTasks: async () => [
        { task_id: "a", objective: "", status: "pending", created_at: "", provenance: "mock" },
        { task_id: "b", objective: "", status: "pending", created_at: "", provenance: "mock" },
        { task_id: "c", objective: "", status: "completed", created_at: "", provenance: "mock" },
      ],
      listWorkflows: async () => [],
    }));
    const t = card("Tasks by status");
    await waitFor(() => expect(t.getByText("2")).toBeInTheDocument());
    expect(t.getByText("1")).toBeInTheDocument();
    await waitFor(() => expect(card("Workflows by status").getByText("None.")).toBeInTheDocument());
    expect(screen.queryByTestId("unavailable")).toBeNull();
  });
});

describe("FR-DB-TSK-003.3 planning summary", () => {
  it("shows 'not available' when the source has no plan data", async () => {
    renderWith(<OverviewView />, stubSource());
    expect(within(screen.getByTestId("planning-summary")).getByText(/not available|no plan/i)).toBeInTheDocument();
  });

  it("shows estimated and verified side by side and the next milestone when plan data exists", async () => {
    const plan = doc([
      item("op", "operation"), item("ph", "phase", "op"),
      task("t1", "ph", sched(0, 1)), task("t2", "ph", sched(1, 2)),
      item("m1", "milestone", "ph", { gates: ["t2"], target: 7 }),
    ]);
    const records = [verified("t1"), rec("t2", "in_progress")];
    const base = stubSource();
    renderWith(<OverviewView />, stubSource({
      capabilities: { ...base.capabilities, planData: true },
      getPlanDocument: async () => plan,
      getProgressRecords: async () => records,
    }));
    const s = within(await screen.findByTestId("pair-op"));
    expect(s.getByText("Estimated (declared):")).toBeInTheDocument();
    expect(s.getByText("Verified (evidenced):")).toBeInTheDocument();
    expect(s.getByTestId("verified")).toHaveTextContent("1 of 2 tasks");
    expect(screen.getByTestId("next-milestone")).toHaveTextContent("Next milestone: m1, target");
  });
});
