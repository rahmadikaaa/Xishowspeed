import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ALL_ACTIONS_OFF, type ActionPort } from "@/actions/action-port";
import { ActionProvider, ActionSlot } from "@/actions/ActionContext";
import { AdapterError } from "@/data/errors";
import { AgentsView, SkillsView } from "@/features/registries";
import { OverviewView } from "@/features/overview/OverviewView";
import { TasksView } from "@/features/tasks/TasksView";
import Page from "@/app/agents/page";
import { AppShell } from "@/ui/AppShell";
import { Nav } from "@/ui/Nav";
import { SourceBanner } from "@/ui/SourceBanner";
import { StateView } from "@/ui/StateView";
import { nav, renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

const apiError = (code: string, message: string, correlation_id: string) =>
  new AdapterError("api", message, { status: 500, api: { code, message, correlation_id } });

describe("FR-DB-NAV-001 routes and navigation", () => {
  it("FR-DB-NAV-001.1 a direct load of /agents renders the shell and the Agents view", async () => {
    nav.pathname = "/agents";
    render(<AppShell><Page /></AppShell>);
    expect(await screen.findByRole("heading", { name: /Agents/ })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByTestId("source-banner")).toBeInTheDocument();
  });

  it("FR-DB-NAV-001.2 the current view is marked with aria-current", () => {
    nav.pathname = "/tasks/t1";
    render(<Nav />);
    expect(screen.getByRole("link", { name: "Tasks" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Agents" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });

  it("FR-DB-NAV-001.2 a sub-page marks itself and not its parent", () => {
    nav.pathname = "/plan";
    render(<Nav />);
    expect(screen.getByRole("link", { name: "Plan & progress" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });
});

describe("FR-DB-NAV-002 source banner and MOCK label", () => {
  it("FR-DB-NAV-002.1 shows MOCK DATA in the banner and in a view that shows mock records", async () => {
    renderWith(<><SourceBanner /><AgentsView /></>);
    expect(screen.getByTestId("mock-label")).toHaveTextContent("MOCK DATA");
    expect(await screen.findByTestId("mock-notice")).toBeInTheDocument();
  });

  it("FR-DB-NAV-002.2 shows no MOCK label for a non-mock source with non-mock records", async () => {
    const agent = { id: "a1", name: "A", description: "", capabilities: [], allowed_tool_ids: [], status: "active", provenance: "core" } as never;
    const source = { ...stubSource({ listAgents: async () => [agent] }), id: "http" } as never;
    renderWith(<><SourceBanner /><AgentsView /></>, source);
    await screen.findByText("a1");
    expect(screen.queryByTestId("mock-label")).toBeNull();
    expect(screen.queryByTestId("mock-notice")).toBeNull();
  });
});

describe("FR-DB-NAV-003 state views", () => {
  it("FR-DB-NAV-003.1 loading state", () => {
    render(<StateView kind="loading" what="agents" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading agents");
  });

  it("FR-DB-NAV-003.1 empty state", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [] }));
    expect(await screen.findByText("No agents found.")).toBeInTheDocument();
  });

  it("FR-DB-NAV-003.2 error state shows code, message and correlation id", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => { throw apiError("BOOM", "it broke", "corr-42"); } }));
    expect(await screen.findByTestId("error-code")).toHaveTextContent("BOOM");
    expect(screen.getByTestId("error-message")).toHaveTextContent("it broke");
    expect(screen.getByTestId("error-correlation")).toHaveTextContent("corr-42");
  });

  it("FR-DB-NAV-003.3 unavailable state names the gap id", () => {
    render(<StateView kind="unavailable" what="Task listing" gap="G-01" />);
    expect(screen.getByTestId("unavailable")).toHaveTextContent("Task listing");
    expect(screen.getByTestId("unavailable")).toHaveTextContent("G-01");
  });

  it("FR-DB-NAV-003.4 an error in one view leaves the others working", async () => {
    const source = stubSource({ listAgents: async () => { throw apiError("BOOM", "agents down", "c-9"); } });
    const first = renderWith(<AgentsView />, source);
    expect(await screen.findByTestId("error-code")).toBeInTheDocument();
    first.unmount();
    renderWith(<SkillsView />, source);
    expect(await screen.findByText("No skills found.")).toBeInTheDocument();
  });

  it("FR-DB-NAV-003.4 an error in one overview card leaves the other cards working", async () => {
    const source = stubSource({ listAgents: async () => { throw apiError("BOOM", "agents down", "c-9"); } });
    renderWith(<OverviewView />, source);
    expect(await screen.findByTestId("error-code")).toHaveTextContent("BOOM");
    const skills = screen.getByRole("heading", { name: "Skills" }).parentElement!;
    expect(await within(skills).findByText("0")).toBeInTheDocument();
    expect(screen.getAllByTestId("unavailable").length).toBeGreaterThan(0);
  });
});

describe("FR-DB-ACT-001 action seam", () => {
  const stubPort = (on: Partial<typeof ALL_ACTIONS_OFF>): ActionPort => ({
    capabilities: { ...ALL_ACTIONS_OFF, ...on },
    run: vi.fn(async () => ({ ok: true })),
  });

  it("FR-DB-ACT-001.1 with no stub port no action control renders", async () => {
    renderWith(<TasksView taskId="t1" />, stubSource());
    await screen.findByTestId("task-detail");
    expect(screen.queryByRole("button", { name: "Create plan" })).toBeNull();
    expect(document.querySelector("[data-action]")).toBeNull();
  });

  it("FR-DB-ACT-001.2 a stub port enabling one action shows only that control", () => {
    render(
      <ActionProvider port={stubPort({ createPlan: true })}>
        <ActionSlot action="createPlan" label="Create plan" />
        <ActionSlot action="approvePlan" label="Approve" />
      </ActionProvider>,
    );
    expect(screen.getByRole("button", { name: "Create plan" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("FR-DB-ACT-001.2 clicking the control calls the port with the action and params", () => {
    const port = stubPort({ createPlan: true });
    render(<ActionProvider port={port}><ActionSlot action="createPlan" label="Create plan" params={{ taskId: "t1" }} /></ActionProvider>);
    screen.getByRole("button", { name: "Create plan" }).click();
    expect(port.run).toHaveBeenCalledWith("createPlan", { taskId: "t1" });
  });
});
