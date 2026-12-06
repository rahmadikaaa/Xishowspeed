import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { render, screen, waitFor, within, type RenderResult } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createHttpAdapter } from "@/data/http-adapter";
import { AdapterError } from "@/data/errors";
import { createMockAdapter } from "@/data/mock-adapter";
import { TASK_ID, WORKFLOW_V2 } from "@/data/mock-fixtures/runtime";
import { createPlanFileClient } from "@/data/plan-source/client";
import { CreativeFlowView } from "@/features/creative-flow/CreativeFlowView";
import { ExecutionGraphView } from "@/features/execution-graph/ExecutionGraphView";
import { OverviewView } from "@/features/overview/OverviewView";
import { PlanView } from "@/features/planning/PlanView";
import { TimelineView } from "@/features/planning/TimelineView";
import { AgentsView, SkillsView, ToolsView } from "@/features/registries";
import { TasksView } from "@/features/tasks/TasksView";
import { WorkflowsView } from "@/features/workflows/WorkflowsView";
import type { GraphDocument } from "@/model/graph";
import type { Workflow, WorkflowStep } from "@/model/runtime";
import { AppShell } from "@/ui/AppShell";
import { BASE, fakeFetch, type Call } from "./helpers/fake-core";
import { dep, doc, est, item, rec, sched, task } from "./helpers/plan-builders";
import { nav, renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

// T-27: NFR-DB-005 (keyboard) and NFR-DB-006 (output safety, local-first). jsdom only: see docs/a11y-walkthrough.md.

const MARKUP = "<img src=x onerror=alert(1)><b>bold</b><i>it</i>";
const noInjected = (root: ParentNode) => {
  expect(root.querySelector("img, b, i, script, iframe, [onerror]")).toBeNull();
};

// ---------------------------------------------------------------- keyboard (NFR-DB-005.1)

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";
/** Elements a keyboard user can reach, in DOM order. */
const tabbable = (root: ParentNode = document.body) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute("disabled") && el.getAttribute("tabindex") !== "-1");

/** Presses Tab until `target` has focus. Fails if it is never reached. */
async function tabTo(user: ReturnType<typeof userEvent.setup>, target: Element, max = 200) {
  for (let i = 0; i < max; i++) {
    if (document.activeElement === target) return;
    await user.tab();
  }
  throw new Error("not reachable by Tab: " + (target as HTMLElement).outerHTML.slice(0, 80));
}
const settled = () => waitFor(() => expect(screen.queryAllByRole("status")).toHaveLength(0));
const node = (id: string) => document.querySelector<SVGElement>(`[data-node="${id}"]`)!;

describe("NFR-DB-005.1 keyboard: shell and tab order of every view", () => {
  it("shell: Refresh and every nav link are reached by Tab in order", async () => {
    const user = userEvent.setup();
    render(<AppShell><p>content</p></AppShell>);
    const expected = tabbable();
    expect(expected).toHaveLength(10);
    expect(expected[0]).toHaveTextContent("Refresh");
    for (const label of ["Overview", "Agents", "Skills", "Tasks", "Workflows", "Tools", "Plan & progress", "Timeline", "Creative flows"]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
    for (const el of expected) {
      await user.tab();
      expect(document.activeElement).toBe(el);
    }
  });

  const views: [string, () => ReactElement, () => Promise<unknown>][] = [
    ["overview", () => <OverviewView />, () => screen.findByTestId("next-milestone")],
    ["agents", () => <AgentsView />, () => screen.findAllByRole("row")],
    ["skills", () => <SkillsView />, () => screen.findAllByRole("row")],
    ["tools", () => <ToolsView />, () => screen.findAllByRole("row")],
    ["tasks list", () => <TasksView />, () => screen.findAllByRole("row")],
    ["task detail", () => <TasksView taskId={TASK_ID} />, () => screen.findByTestId("task-detail")],
    ["workflows list", () => <WorkflowsView />, () => screen.findAllByRole("row")],
    ["workflow detail", () => <WorkflowsView workflowId={WORKFLOW_V2} />, () => screen.findByTestId("workflow-detail")],
    ["execution graph", () => <ExecutionGraphView workflowId={WORKFLOW_V2} />, () => screen.findByTestId("graph-canvas")],
    ["creative flows", () => <CreativeFlowView />, () => screen.findByTestId("graph-canvas")],
    ["plan", () => <PlanView />, () => screen.findByTestId("progress-tree")],
    ["timeline", () => <TimelineView />, () => screen.findByTestId("gantt")],
  ];

  it.each(views)("%s: every control is a tab stop and Tab visits them in order", async (_name, make, ready) => {
    const user = userEvent.setup();
    const { container } = renderWith(make());
    await ready();
    await settled();
    // No control is removed from the tab order, and role=button/link elements are focusable.
    expect(container.querySelector('[tabindex="-1"]')).toBeNull();
    for (const el of container.querySelectorAll('[role="button"]:not(button)')) expect(el).toHaveAttribute("tabindex", "0");
    const expected = tabbable(container);
    for (const el of expected) {
      await user.tab();
      expect(document.activeElement).toBe(el);
    }
  });
});

describe("NFR-DB-005.1 keyboard: operating each interactive view", () => {
  it("registries: Enter selects a row, Space or Enter again clears it", async () => {
    const user = userEvent.setup();
    renderWith(<AgentsView />);
    const buttons = await screen.findAllByRole("button", { name: /^agent-/ });
    await tabTo(user, buttons[0]);
    await user.keyboard("{Enter}");
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("detail")).toBeInTheDocument();
    await user.keyboard(" ");
    expect(buttons[0]).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("detail")).toBeNull();
  });

  it("id lookup: typing an id and pressing Enter opens it", async () => {
    const user = userEvent.setup();
    renderWith(<TasksView />, stubSource());
    const input = await screen.findByRole("textbox", { name: /Task id/ });
    await tabTo(user, input);
    await user.keyboard("t-9{Enter}");
    expect(nav.push).toHaveBeenCalledWith("/tasks/t-9");
  });

  it("execution graph: Tab to a node, Enter/Space select it, inspector links follow by keyboard, Escape clears", async () => {
    const user = userEvent.setup();
    renderWith(<ExecutionGraphView workflowId={WORKFLOW_V2} />);
    await screen.findByTestId("graph-canvas");
    await tabTo(user, node("st-d"));
    await user.keyboard("{Enter}");
    expect(node("st-d")).toHaveAttribute("aria-pressed", "true");
    const inspector = await screen.findByTestId("step-inspector");
    expect(inspector).toHaveTextContent("Merge drafts");
    expect(screen.getByTestId("state-reason")).toHaveTextContent("Blocked by st-c (failed)");
    // Follow an upstream link by keyboard.
    const up = within(inspector).getByRole("button", { name: "Draft right" });
    await tabTo(user, up);
    await user.keyboard(" ");
    expect(screen.getByTestId("step-inspector")).toHaveTextContent("Draft right");
    expect(node("st-c")).toHaveAttribute("aria-pressed", "true");
    // Escape on the focused node clears the selection.
    node("st-c").focus();
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("step-inspector")).toBeNull();
  });

  it("execution graph: the text alternative is reachable and togglable by keyboard (NFR-DB-005.3)", async () => {
    const user = userEvent.setup();
    renderWith(<ExecutionGraphView workflowId={WORKFLOW_V2} />);
    await screen.findByTestId("graph-canvas");
    const toggle = screen.getByRole("button", { name: "Show as text" });
    await tabTo(user, toggle);
    await user.keyboard("{Enter}");
    expect(screen.queryByTestId("graph-canvas")).toBeNull();
    expect(screen.getByRole("button", { name: "Show diagram" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText(/Merge drafts/).length).toBeGreaterThan(0);
  });

  it("creative flow: Tab to a node, Enter selects it, inspector neighbours are keyboard buttons", async () => {
    const user = userEvent.setup();
    renderWith(<CreativeFlowView />);
    await screen.findByTestId("graph-canvas");
    await tabTo(user, node("idea-1"));
    await user.keyboard("{Enter}");
    const inspector = await screen.findByTestId("flow-inspector");
    const next = within(inspector).getByRole("button", { name: "Plot: the message" });
    await tabTo(user, next);
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("flow-inspector")).toHaveTextContent("Plot: the message");
    expect(node("plot-1")).toHaveAttribute("aria-pressed", "true");
  });

  it("timeline: rows select with Enter and clear with Escape, groups collapse, table alternative toggles", async () => {
    const user = userEvent.setup();
    const { container } = renderWith(<TimelineView />);
    const gantt = await screen.findByTestId("gantt");
    const row = gantt.querySelector<HTMLButtonElement>("[data-row] button[aria-pressed]")!;
    await tabTo(user, row);
    await user.keyboard("{Enter}");
    expect(row).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    expect(row).toHaveAttribute("aria-pressed", "false");

    const fold = gantt.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
    await tabTo(user, fold);
    await user.keyboard("{Enter}");
    expect(fold).toHaveAttribute("aria-expanded", "false");

    const toTable = screen.getByRole("button", { name: "Show as table" });
    await tabTo(user, toTable);
    await user.keyboard("{Enter}");
    expect(container.querySelector('[data-testid="schedule-table"]')).not.toBeNull();
    expect(screen.queryByTestId("gantt")).toBeNull();
  });
});

// ---------------------------------------------------------------- markup (NFR-DB-006.2)

const step = (id: string, o: Partial<WorkflowStep> = {}): WorkflowStep => ({
  step_id: id, name: `n-${id}`, objective: `o-${id}`, sequence: 1, depends_on: [], agent_id: "a1", skill_ids: [], status: "pending", provenance: "runtime", ...o,
});
const wf = (steps: WorkflowStep[]): Workflow => ({ workflow_id: "w1", task_id: "t1", plan_version: 1, status: "approved", steps, provenance: "runtime" });

describe("NFR-DB-006.2 markup in untrusted fields renders as text", () => {
  // Task objective and execution error text are covered in tasks-view.test.tsx; node labels and creative attributes in
  // graph-canvas.test.tsx and creative-flow.test.tsx; agent, skill and tool descriptions in registries.test.tsx.
  // The cases below add the remaining fields.

  it("Core error code, message, correlation id and issue list", async () => {
    const err = new AdapterError("api", MARKUP, {
      status: 400, api: { code: MARKUP, message: MARKUP, correlation_id: MARKUP }, issues: [MARKUP],
    });
    const { container } = renderWith(<TasksView taskId="t1" />, stubSource({ getTask: async () => { throw err; } }));
    expect(await screen.findByTestId("error-code")).toHaveTextContent(MARKUP);
    expect(screen.getByTestId("error-message")).toHaveTextContent(MARKUP);
    expect(screen.getByTestId("error-correlation")).toHaveTextContent(MARKUP);
    expect(container.querySelectorAll("li")[0]).toHaveTextContent(MARKUP);
    noInjected(container);
  });

  it("a non-API error message (network, shape) renders as text", async () => {
    const err = new AdapterError("shape", MARKUP, { issues: [MARKUP] });
    const { container } = renderWith(<TasksView taskId="t1" />, stubSource({ getTask: async () => { throw err; } }));
    expect(await screen.findByTestId("error-message")).toHaveTextContent(MARKUP);
    noInjected(container);
  });

  it("workflow step name, objective, agent and skills in the workflow table and the graph inspector", async () => {
    const w = wf([step("s1", { name: MARKUP, objective: MARKUP, agent_id: MARKUP, skill_ids: [MARKUP] })]);
    const caps = { listTasks: false, listWorkflows: false, queryEvents: false, planData: false, creativeGraph: false, artifactRead: false };
    const source = stubSource({ capabilities: caps, getWorkflow: async () => w });
    const table = renderWith(<WorkflowsView workflowId="w1" />, source);
    await screen.findByTestId("workflow-detail");
    const row = table.container.querySelector("tbody tr")!;
    expect(row).toHaveTextContent(MARKUP);
    noInjected(table.container);
    table.unmount();

    const user = userEvent.setup();
    const g = renderWith(<ExecutionGraphView workflowId="w1" />, source);
    await screen.findByTestId("graph-canvas");
    await tabTo(user, node("s1"));
    await user.keyboard("{Enter}");
    const inspector = await screen.findByTestId("step-inspector");
    expect(inspector).toHaveTextContent(MARKUP);
    noInjected(g.container);
  });

  it("graph validation findings that echo node and edge ids", async () => {
    const bad: GraphDocument = {
      id: "g", kind: "k", title: MARKUP, provenance: "mock", constraints: { acyclic: true },
      nodes: [{ id: MARKUP, label: "x", node_type: "t", attributes: {} }],
      edges: [{ id: "e1", from: MARKUP, to: MARKUP + "-missing" }],
    };
    const base = createMockAdapter();
    const { container } = renderWith(<CreativeFlowView />, { ...base, listCreativeGraphs: async () => [bad] });
    const alert = await screen.findByTestId("graph-invalid");
    expect(alert).toHaveTextContent(MARKUP);
    noInjected(container);
  });

  it("graph node attribute values and status in the creative inspector, and the graph title", async () => {
    const base = createMockAdapter();
    const [d] = await base.listCreativeGraphs!();
    const bad = {
      ...d, title: MARKUP,
      nodes: d.nodes.map((n) => (n.id === "idea-1" ? { ...n, status: MARKUP, node_type: MARKUP, attributes: { [MARKUP]: MARKUP } } : n)),
    };
    const user = userEvent.setup();
    const { container } = renderWith(<CreativeFlowView />, { ...base, listCreativeGraphs: async () => [bad] });
    await screen.findByTestId("graph-canvas");
    await tabTo(user, node("idea-1"));
    await user.keyboard("{Enter}");
    const inspector = await screen.findByTestId("flow-inspector");
    expect(inspector).toHaveTextContent(MARKUP);
    expect(inspector.querySelectorAll("dt")).toSatisfy((dts: NodeListOf<Element>) => [...dts].some((d) => d.textContent === MARKUP));
    expect(screen.getByRole("option", { name: MARKUP })).toBeInTheDocument();
    noInjected(container);
  });

  it("schema payload values in skill and tool detail", async () => {
    const schema = { description: MARKUP, enum: [MARKUP] };
    const skill = { id: "sk1", name: "S", description: "d", version: "1", status: "active", input_schema: schema, output_schema: schema, provenance: "runtime" as const };
    const tool = { id: "t1", name: "T", description: "d", status: "active", input_schema: schema, output_schema: schema, permission_policy_ref: MARKUP, provenance: "runtime" as const };
    const user = userEvent.setup();
    for (const [ui, id, source] of [
      [<SkillsView key="s" />, "sk1", stubSource({ listSkills: async () => [skill] })],
      [<ToolsView key="t" />, "t1", stubSource({ listTools: async () => [tool] })],
    ] as const) {
      const { container, unmount } = renderWith(ui, source);
      const btn = await screen.findByRole("button", { name: id });
      await tabTo(user, btn);
      await user.keyboard("{Enter}");
      const detail = await screen.findByTestId("detail");
      expect(detail.querySelector("pre")).toHaveTextContent(MARKUP);
      noInjected(container);
      unmount();
    }
  });

  it("task objective in a task list row and in the task detail (list/detail share the same text path)", async () => {
    const t = { task_id: "t1", objective: MARKUP, status: "pending", created_at: MARKUP, active_workflow_ref: MARKUP, provenance: "runtime" as const };
    const caps = { listTasks: true, listWorkflows: false, queryEvents: false, planData: false, creativeGraph: false, artifactRead: false };
    const source = stubSource({ capabilities: caps, listTasks: async () => [t], getTask: async () => t });
    const a = renderWith(<TasksView />, source);
    expect((await screen.findAllByText(MARKUP)).length).toBeGreaterThan(0);
    noInjected(a.container);
    a.unmount();
    const b = renderWith(<TasksView taskId="t1" />, source);
    expect(await screen.findByTestId("task-detail")).toHaveTextContent(MARKUP);
    noInjected(b.container);
  });

  it("plan item titles, requirement refs and data problems in plan, timeline (chart, table, unscheduled) and overview", async () => {
    const d = doc(
      [
        item("O", "operation", undefined, { title: MARKUP }),
        task("A", "O", { title: MARKUP, requirement_refs: [MARKUP], ...sched(0, 3), ...est(3) }),
        task("U", "O", { title: MARKUP }),
        item("M", "milestone", "O", { title: MARKUP, target: 3 }),
      ],
      [dep("d1", "A", "U")],
    );
    d.title = MARKUP;
    const caps = { listTasks: false, listWorkflows: false, queryEvents: false, planData: true, creativeGraph: false, artifactRead: false };
    const source = stubSource({ capabilities: caps, getPlanDocument: async () => d, getProgressRecords: async () => [rec("A"), rec(MARKUP)] });
    const user = userEvent.setup();

    const plan = renderWith(<PlanView />, source);
    await screen.findByTestId("progress-tree");
    expect(screen.getByTestId("checklist")).toHaveTextContent(MARKUP);
    noInjected(plan.container);
    plan.unmount();

    const tl = renderWith(<TimelineView />, source);
    const gantt = await screen.findByTestId("gantt");
    expect(gantt).toHaveTextContent(MARKUP);
    expect(screen.getByTestId("unscheduled")).toHaveTextContent(MARKUP);
    noInjected(tl.container);
    await user.click(screen.getByRole("button", { name: "Show as table" }));
    expect(screen.getByTestId("schedule-table")).toHaveTextContent(MARKUP);
    noInjected(tl.container);
    tl.unmount();

    const ov = renderWith(<OverviewView />, source);
    await screen.findByTestId("next-milestone");
    expect(screen.getByTestId("planning-summary")).toHaveTextContent(MARKUP);
    noInjected(ov.container);
  });

  it("source banner and health values from the Core (service name and version)", async () => {
    const source = stubSource({ health: async () => ({ status: MARKUP, service: MARKUP, version: MARKUP }) });
    const { container } = renderWith(<OverviewView />, source);
    expect((await screen.findAllByText(MARKUP)).length).toBeGreaterThan(0);
    noInjected(container);
  });
});

// ---------------------------------------------------------------- local-first (NFR-DB-006.1)

const SRC = join(process.cwd(), "src");
const sources = (dir = SRC): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.(tsx?|css|mjs|html)$/.test(e.name) ? [join(dir, e.name)] : []));
const rel = (f: string) => relative(SRC, f).replaceAll("\\", "/");

describe("NFR-DB-006.1 no request leaves the configured Core host", () => {
  afterEach(() => vi.restoreAllMocks());

  it("src contains no external URL other than the localhost default Core URL", () => {
    const hits: string[] = [];
    for (const f of sources()) {
      readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
        for (const m of line.matchAll(/(https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)]*|https?:\/\/[^\s"'`)]+/gi)) {
          if (!/^https?:\/\/localhost(:\d+)?(\/|$)/.test(m[0])) hits.push(`${rel(f)}:${i + 1}: ${m[0]}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it("src has no CDN, analytics, remote font, remote import or raw-HTML API", () => {
    const banned: [string, RegExp][] = [
      ["remote font or import", /@import\s+url|url\(\s*['"]?(https?:)?\/\//],
      ["next/font/google", /next\/font\/google/],
      ["analytics or telemetry", /google-analytics|googletagmanager|gtag\(|@vercel\/analytics|@vercel\/speed-insights|sentry|segment\.|posthog|mixpanel|telemetry/i],
      ["external tag", /<(script|link|iframe|img|video|audio|embed|object)\b/],
      ["raw HTML API", /dangerouslySetInnerHTML|\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write/],
      ["other network API", /sendBeacon|XMLHttpRequest|WebSocket|EventSource|new Image\(|importScripts/],
    ];
    const hits: string[] = [];
    for (const f of sources()) {
      readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
        for (const [name, re] of banned) if (re.test(line)) hits.push(`${rel(f)}:${i + 1}: ${name}: ${line.trim()}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it("only the runtime adapter and the same-origin plan client call fetch", () => {
    const allowed = new Set(["data/http-adapter/index.ts", "data/plan-source/client.ts"]);
    const hits = sources().filter((f) => /\bfetch\s*\(/.test(readFileSync(f, "utf8"))).map(rel).filter((f) => !allowed.has(f));
    expect(hits).toEqual([]);
  });

  it("the runtime adapter sends only GET requests to the configured host, even for hostile ids", async () => {
    const calls: Call[] = [];
    const port = createHttpAdapter({ baseUrl: BASE, fetchFn: fakeFetch(calls) });
    const ids = ["t-1", "//evil.example/x", "http://evil.example/x", "..%2f..%2f", "@evil.example", "\\\\evil.example"];
    for (const id of ids) {
      await Promise.allSettled([port.getTask(id), port.getTaskExecutions(id), port.getWorkflow(id), port.getExecution(id)]);
    }
    await Promise.allSettled([port.health(), port.listAgents(), port.listSkills(), port.listTools()]);
    expect(calls.length).toBeGreaterThan(20);
    for (const c of calls) {
      expect(new URL(c.url).origin).toBe(new URL(BASE).origin);
      expect(c.url.startsWith(BASE + "/")).toBe(true);
      expect(c.method).toBe("GET");
    }
  });

  it("the runtime views issue only configured-host requests and never call the global fetch", async () => {
    const calls: Call[] = [];
    const globalFetch = vi.spyOn(globalThis, "fetch");
    const source = createHttpAdapter({ baseUrl: BASE, fetchFn: fakeFetch(calls) });
    const views = [<OverviewView key="o" />, <AgentsView key="a" />, <SkillsView key="s" />, <ToolsView key="t" />, <TasksView key="td" taskId="t-1" />, <WorkflowsView key="w" workflowId="w-1" />, <ExecutionGraphView key="g" workflowId="w-1" />];
    const rendered: RenderResult[] = views.map((v) => renderWith(v, source));
    await waitFor(() => expect(screen.queryAllByRole("status")).toHaveLength(0));
    rendered.forEach((r) => r.unmount());
    expect(calls.length).toBeGreaterThan(5);
    expect(calls.every((c) => c.url.startsWith(BASE + "/") && c.method === "GET")).toBe(true);
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("the mock source makes no network request at all", async () => {
    const globalFetch = vi.spyOn(globalThis, "fetch");
    const rendered = [<OverviewView key="o" />, <ExecutionGraphView key="g" workflowId={WORKFLOW_V2} />, <CreativeFlowView key="c" />, <TimelineView key="t" />, <PlanView key="p" />]
      .map((v) => renderWith(v));
    await waitFor(() => expect(screen.queryAllByRole("status")).toHaveLength(0));
    rendered.forEach((r) => r.unmount());
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("the plan file client reads only the same-origin /api/plan route with GET", async () => {
    const seen: { url: string; method?: string }[] = [];
    const f = (async (u: RequestInfo | URL, init?: RequestInit) => {
      seen.push({ url: String(u), method: init?.method });
      return new Response(JSON.stringify({ error: { code: "NO_PLAN", message: "none" } }), { status: 404 });
    }) as typeof fetch;
    const client = createPlanFileClient(f);
    await client.getPlanDocument();
    await client.getProgressRecords();
    expect(seen).toEqual([{ url: "/api/plan", method: "GET" }, { url: "/api/plan", method: "GET" }]);
  });
});
