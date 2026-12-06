import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { stubSource } from "./helpers/stub-source";
import { renderWith } from "./helpers/render";
import { TasksView } from "@/features/tasks/TasksView";
import { ExecutionTable } from "@/ui/ExecutionTable";
import type { Execution } from "@/model/runtime";

const exec = (o: Partial<Execution> = {}): Execution => ({
  execution_id: "e1", task_id: "t1", agent_id: "a1", status: "completed", attempt: 1, loaded_skills: [], provenance: "runtime", ...o,
});
const MARKUP = '<img src=x onerror="alert(1)"><b>bold</b>';

describe("T-10 Tasks view", () => {
  it("FR-DB-TSK-001 shows task listing unavailable (G-01) when the source cannot list tasks", async () => {
    renderWith(<TasksView />, stubSource());
    const msg = await screen.findByTestId("unavailable");
    expect(msg).toHaveTextContent("Task listing not available from the current source (G-01)");
  });

  it("FR-DB-TSK-001 task detail shows fields and executions", async () => {
    const source = stubSource({
      getTask: async () => ({ task_id: "t1", objective: "Do it", status: "running", created_at: "2026-01-01T00:00:00Z", active_workflow_ref: "w1", provenance: "runtime" }),
      getTaskExecutions: async () => [exec({ error_code: "E_X" })],
    });
    const { container } = renderWith(<TasksView taskId="t1" />, source);
    const detail = await screen.findByTestId("task-detail");
    expect(detail).toHaveTextContent("Do it");
    expect(detail).toHaveTextContent("running");
    expect(within(detail).getByRole("link", { name: "w1" })).toHaveAttribute("href", "/workflows/w1");
    const row = (await screen.findByText("e1")).closest("tr")!;
    expect(row).toHaveTextContent("a1");
    expect(row).toHaveTextContent("E_X");
    expect(container.querySelector("a[href='/workflows/w1']")).not.toBeNull();
  });

  it("FR-DB-TSK-001 task without a workflow shows none; no executions shows empty state", async () => {
    renderWith(<TasksView taskId="t1" />, stubSource());
    expect(await screen.findByText("none")).toBeInTheDocument();
    expect(await screen.findByText(/No executions found/)).toBeInTheDocument();
  });

  it("FR-DB-TSK-001 unknown task shows the API error", async () => {
    renderWith(<TasksView taskId="nope" />, stubSource());
    expect(await screen.findByTestId("error-code")).toHaveTextContent("NOT_FOUND");
  });

  it("NFR-DB-006 objective with markup is shown as text in list and detail", async () => {
    const task = { task_id: "t1", objective: MARKUP, status: "pending", created_at: "2026-01-01T00:00:00Z", provenance: "runtime" as const };
    const caps = { listTasks: true, listWorkflows: false, queryEvents: false, planData: false, creativeGraph: false, artifactRead: false };
    const source = stubSource({ capabilities: caps, listTasks: async () => [task], getTask: async () => task });
    const list = renderWith(<TasksView />, source);
    expect(await screen.findByText(MARKUP)).toBeInTheDocument();
    expect(list.container.querySelector("img, b")).toBeNull();
    list.unmount();
    const detail = renderWith(<TasksView taskId="t1" />, source);
    expect(await screen.findByTestId("task-detail")).toHaveTextContent(MARKUP);
    expect(detail.container.querySelector("img, b")).toBeNull();
  });

  describe("ExecutionTable", () => {
    it("renders unavailable for missing times and hides detailed columns by default", () => {
      renderWith(<ExecutionTable executions={[exec()]} />);
      expect(screen.getAllByText("unavailable")).toHaveLength(2);
      expect(screen.queryByText("Loaded skills")).toBeNull();
    });

    it("detailed mode shows loaded skills and error text; markup stays text", () => {
      const { container } = renderWith(
        <ExecutionTable detailed executions={[exec({ loaded_skills: [{ skill_id: "s", skill_version: "1" }], error_code: "E", error_message: MARKUP })]} />,
      );
      expect(screen.getByText("s@1")).toBeInTheDocument();
      expect(screen.getByText(`E: ${MARKUP}`)).toBeInTheDocument();
      expect(container.querySelector("img, b")).toBeNull();
    });

    it("shows an empty message for no executions", () => {
      renderWith(<ExecutionTable executions={[]} />);
      expect(screen.getByText("No executions found.")).toBeInTheDocument();
    });
  });
});
