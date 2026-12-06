import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readConfig } from "@/config";
import { createSource } from "@/data";
import type { GapId } from "@/data/errors";
import { CreativeFlowView } from "@/features/creative-flow/CreativeFlowView";
import { ExecutionGraphView } from "@/features/execution-graph/ExecutionGraphView";
import { OverviewView } from "@/features/overview/OverviewView";
import { PlanView } from "@/features/planning/PlanView";
import { TimelineView } from "@/features/planning/TimelineView";
import { AgentsView, SkillsView, ToolsView } from "@/features/registries";
import { TasksView } from "@/features/tasks/TasksView";
import { WorkflowsView } from "@/features/workflows/WorkflowsView";
import { SourceBanner } from "@/ui/SourceBanner";
import { renderWith } from "./helpers/render";
import { BASE, fakeFetch, type Call } from "./helpers/fake-core";

// FR-DB-MOK-002, FR-DB-INT-004, FR-DB-NAV-003, NFR-DB-002.
// The only thing that differs between the two runs is the environment passed to readConfig.
const ENV = {
  mock: { NEXT_PUBLIC_DASHBOARD_SOURCE: "mock" },
  runtime: { NEXT_PUBLIC_DASHBOARD_SOURCE: "runtime", NEXT_PUBLIC_CORE_BASE_URL: BASE },
} as const;
type Mode = keyof typeof ENV;

/** `ids` is route data (what the user types or clicks), not view code. */
const IDS = { mock: { task: "task-sample-1", wf: "wf-sample-v2" }, runtime: { task: "t-1", wf: "w-1" } } as const;

interface ViewCase {
  name: string;
  view: (ids: { task: string; wf: string }) => React.ReactElement;
  /** Test id that proves data is shown. */
  data: string;
  /** Under the runtime adapter the view may show this gap instead of data. */
  gap?: GapId;
}
const VIEWS: ViewCase[] = [
  { name: "Overview", view: () => <OverviewView />, data: "planning-summary", gap: "G-01" },
  { name: "Agents", view: () => <AgentsView />, data: "detail" },
  { name: "Skills", view: () => <SkillsView />, data: "detail" },
  { name: "Tools", view: () => <ToolsView />, data: "detail" },
  { name: "Tasks list", view: () => <TasksView />, data: "unavailable-or-table", gap: "G-01" },
  { name: "Task detail", view: (i) => <TasksView taskId={i.task} />, data: "task-detail" },
  { name: "Workflows list", view: () => <WorkflowsView />, data: "unavailable-or-table", gap: "G-02" },
  { name: "Workflow detail", view: (i) => <WorkflowsView workflowId={i.wf} />, data: "workflow-detail" },
  { name: "Execution graph", view: (i) => <ExecutionGraphView workflowId={i.wf} />, data: "graph-canvas" },
  { name: "Creative flows", view: () => <CreativeFlowView />, data: "graph-canvas", gap: "G-06" },
  { name: "Plan", view: () => <PlanView />, data: "progress-tree", gap: "G-05" },
  { name: "Timeline", view: () => <TimelineView />, data: "unscheduled", gap: "G-05" },
];
// Registries only show a detail pane after a click, so they use their table as the data marker.
const marker = (v: ViewCase) => (["Agents", "Skills", "Tools"].includes(v.name) ? "table" : v.data);

afterEach(() => vi.unstubAllGlobals());

function run(mode: Mode, v: ViewCase) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", fakeFetch(calls)); // stands in for the Core; the mock run never calls it
  const source = createSource(readConfig(ENV[mode]));
  renderWith(<><SourceBanner />{v.view(IDS[mode])}</>, source);
  return calls;
}
const settled = () => waitFor(() => expect(screen.queryAllByRole("status")).toHaveLength(0));
// Plan data problems and schedule warnings also use role=alert. They are data, not load errors.
const errorAlerts = () => screen.queryAllByTestId(/^(error-code|error-message|core-unreachable|graph-invalid)$/);
const has = (m: string) => (m === "table" ? screen.queryAllByRole("table").length > 0 : screen.queryAllByTestId(m).length > 0);

describe("T-26 every view runs under both adapters by configuration only", () => {
  describe.each(VIEWS)("$name", (v) => {
    it("mock: shows data labelled MOCK DATA, no request", async () => {
      const calls = run("mock", v);
      await settled();
      expect(screen.getByTestId("source-name")).toHaveTextContent("Mock");
      expect(screen.getAllByTestId("mock-notice").length).toBeGreaterThan(0);
      expect(errorAlerts()).toEqual([]);
      expect(screen.queryByTestId("unavailable")).toBeNull();
      const m = v.data === "unavailable-or-table" ? "table" : marker(v);
      expect(has(m)).toBe(true);
      expect(calls).toEqual([]);
    });

    it("runtime: shows data or its unavailable message with the gap id, GET to the Core host only", async () => {
      const calls = run("runtime", v);
      await settled();
      expect(screen.getByTestId("source-name")).toHaveTextContent("Runtime");
      expect(screen.queryByTestId("mock-notice")).toBeNull();
      expect(screen.queryByTestId("mock-label")).toBeNull();
      expect(errorAlerts()).toEqual([]);
      const gapText = [...screen.queryAllByTestId("unavailable"), ...screen.queryAllByTestId("no-plan-data")].map((e) => e.textContent).join(" ");
      if (v.gap && /Plan|Timeline/.test(v.name)) {
        expect(screen.getByTestId("no-plan-data")).toHaveTextContent(v.gap);
      } else if (v.gap) {
        expect(gapText).toContain(v.gap);
      }
      if (!v.gap) expect(has(marker(v))).toBe(true);
      for (const c of calls) {
        expect(c.method).toBe("GET");
        expect(c.url.startsWith(BASE)).toBe(true);
      }
    });
  });

  it("Overview under runtime names each missing capability's gap (G-01, G-02, G-05)", async () => {
    run("runtime", VIEWS[0]);
    await settled();
    const text = screen.getAllByTestId("unavailable").map((e) => e.textContent).join(" ") + screen.getByTestId("no-plan-data").textContent;
    for (const g of ["G-01", "G-02", "G-05"]) expect(text).toContain(g);
    expect(screen.getAllByRole("link", { name: "1" }).length).toBeGreaterThan(0); // agents, skills, tools counts
  });
});

describe("T-26 no view code knows which adapter is active", () => {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  it("view and UI files import no config, no adapter, and never compare the source id to a literal", () => {
    const src = join(__dirname, "../src");
    const viewFiles = ["features", "graph-core", "ui", "actions"]
      .flatMap((d) => walk(join(src, d)))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      // AppShell is the single composition point. SourceBanner and evidence.ts only read the id to label mock data.
      .filter((f) => !/AppShell\.tsx$|SourceBanner\.tsx$|planning[\\/]evidence\.ts$/.test(f));
    const offenders = viewFiles.filter((f) => {
      const t = readFileSync(f, "utf8");
      return /from "@\/config"|data\/(mock|http)-adapter|createSource|source\.id\s*[!=]==?\s*["']|process\.env/.test(t);
    });
    expect(offenders).toEqual([]);
  });
});
