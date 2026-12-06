import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentsView, SkillsView, ToolsView } from "@/features/registries";
import type { Agent, Skill, Tool } from "@/model/runtime";
import { renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

const agent = (o: Partial<Agent> = {}): Agent => ({
  id: "ag1", name: "Agent One", description: "does things", capabilities: ["sk1", "sk2"],
  configuration_ref: "cfg://opaque/ag1", allowed_tool_ids: ["t1", "t-missing"], status: "active", provenance: "runtime", ...o,
});
const skill = (o: Partial<Skill> = {}): Skill => ({
  id: "sk1", name: "Skill One", description: "skill desc", version: "1.2.0", status: "active",
  input_schema: { type: "object" }, output_schema: { type: "string" }, provenance: "runtime", ...o,
});
const tool = (o: Partial<Tool> = {}): Tool => ({
  id: "t1", name: "Tool One", description: "tool desc", status: "active",
  input_schema: { a: 1 }, output_schema: { b: 2 }, permission_policy_ref: "policy://opaque/t1", provenance: "runtime", ...o,
});

const open = async (id: string) => {
  fireEvent.click(await screen.findByRole("button", { name: id }));
  return within(screen.getByTestId("detail"));
};

describe("FR-DB-REG-001 registry views", () => {
  it("FR-DB-REG-001 agents list shows id, name and status", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent()] }));
    const row = (await screen.findByRole("button", { name: "ag1" })).closest("tr")!;
    expect(row).toHaveTextContent("Agent One");
    expect(row).toHaveTextContent("active");
  });

  it("FR-DB-REG-001 skills list shows version column; tools list does not", async () => {
    const { unmount } = renderWith(<SkillsView />, stubSource({ listSkills: async () => [skill()] }));
    const row = (await screen.findByRole("button", { name: "sk1" })).closest("tr")!;
    expect(screen.getByRole("columnheader", { name: "Version" })).toBeInTheDocument();
    expect(row).toHaveTextContent("1.2.0");
    unmount();
    renderWith(<ToolsView />, stubSource({ listTools: async () => [tool()] }));
    await screen.findByRole("button", { name: "t1" });
    expect(screen.queryByRole("columnheader", { name: "Version" })).toBeNull();
  });

  it("FR-DB-REG-001 agent detail shows description, capabilities, allowed tools and configuration_ref as opaque text", async () => {
    renderWith(<AgentsView />, stubSource({
      listAgents: async () => [agent()], listTools: async () => [tool()],
    }));
    const d = await open("ag1");
    expect(d.getByText("does things")).toBeInTheDocument();
    expect(d.getByText("sk1, sk2")).toBeInTheDocument();
    expect(d.getByText("cfg://opaque/ag1")).toBeInTheDocument();
    expect(d.queryByRole("link")).toBeNull();
  });

  it("FR-DB-REG-001 agent with empty allowed_tool_ids shows 'no tools allowed'", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent({ allowed_tool_ids: [] })] }));
    const d = await open("ag1");
    expect(d.getByText("no tools allowed")).toBeInTheDocument();
  });

  it("FR-DB-REG-001 agent detail resolves tool names and shows bare id for unknown tools", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent()], listTools: async () => [tool()] }));
    const d = await open("ag1");
    await waitFor(() => expect(d.getByText("t1 (Tool One)")).toBeInTheDocument());
    expect(d.getByText("t-missing")).toBeInTheDocument();
  });

  it("FR-DB-REG-001 agent detail shows 'unavailable' for tool cross-reference when tools cannot be loaded", async () => {
    renderWith(<AgentsView />, stubSource({
      listAgents: async () => [agent({ allowed_tool_ids: ["t1"] })],
      listTools: async () => { throw new Error("down"); },
    }));
    const d = await open("ag1");
    await waitFor(() => expect(d.getByText("unavailable")).toBeInTheDocument());
    expect(d.getByText(/^t1/)).toBeInTheDocument();
  });

  it("FR-DB-REG-001 missing configuration_ref shows 'unavailable'", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent({ configuration_ref: undefined, allowed_tool_ids: [] })] }));
    const d = await open("ag1");
    expect(d.getByText("unavailable")).toBeInTheDocument();
  });

  it("FR-DB-REG-001 skill detail shows version, schemas and supporting agents", async () => {
    renderWith(<SkillsView />, stubSource({
      listSkills: async () => [skill()],
      listAgents: async () => [agent(), agent({ id: "ag2", capabilities: [] })],
    }));
    const d = await open("sk1");
    expect(d.getByText("skill desc")).toBeInTheDocument();
    expect(d.getByText("1.2.0")).toBeInTheDocument();
    expect(d.getByText(/"type": "object"/)).toBeInTheDocument();
    expect(d.getByText(/"type": "string"/)).toBeInTheDocument();
    await waitFor(() => expect(d.getByText("ag1")).toBeInTheDocument());
    expect(d.queryByText("ag2")).toBeNull();
  });

  it("FR-DB-REG-001 skill detail shows 'unavailable' for agents when agents cannot be loaded", async () => {
    renderWith(<SkillsView />, stubSource({
      listSkills: async () => [skill({ input_schema: undefined, output_schema: undefined })],
      listAgents: async () => { throw new Error("down"); },
    }));
    const d = await open("sk1");
    await waitFor(() => expect(d.getAllByText("unavailable").length).toBe(3));
  });

  it("FR-DB-REG-001 skill with no supporting agent says so", async () => {
    renderWith(<SkillsView />, stubSource({ listSkills: async () => [skill()], listAgents: async () => [agent({ capabilities: [] })] }));
    const d = await open("sk1");
    await waitFor(() => expect(d.getByText("none (by agent capability lists)")).toBeInTheDocument());
  });

  it("FR-DB-REG-001 tool detail shows schemas, opaque permission_policy_ref and agents allowing it", async () => {
    renderWith(<ToolsView />, stubSource({
      listTools: async () => [tool()],
      listAgents: async () => [agent(), agent({ id: "ag2", allowed_tool_ids: [] })],
    }));
    const d = await open("t1");
    expect(d.getByText("tool desc")).toBeInTheDocument();
    expect(d.getByText("policy://opaque/t1")).toBeInTheDocument();
    expect(d.getByText(/"a": 1/)).toBeInTheDocument();
    expect(d.getByText(/"b": 2/)).toBeInTheDocument();
    await waitFor(() => expect(d.getByText("ag1")).toBeInTheDocument());
    expect(d.queryByText("ag2")).toBeNull();
  });

  it("FR-DB-REG-001 tool detail shows 'unavailable' for agents when agents cannot be loaded", async () => {
    renderWith(<ToolsView />, stubSource({
      listTools: async () => [tool()],
      listAgents: async () => { throw new Error("down"); },
    }));
    const d = await open("t1");
    await waitFor(() => expect(d.getByText("unavailable")).toBeInTheDocument());
  });

  it("FR-DB-REG-001 tool with no allowing agent shows 'none'", async () => {
    renderWith(<ToolsView />, stubSource({ listTools: async () => [tool()], listAgents: async () => [agent({ allowed_tool_ids: [] })] }));
    const d = await open("t1");
    await waitFor(() => expect(d.getByText("none")).toBeInTheDocument());
  });

  it("FR-DB-REG-001 selecting the same row again clears the detail", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent()] }));
    await open("ag1");
    fireEvent.click(screen.getByRole("button", { name: "ag1" }));
    expect(screen.queryByTestId("detail")).toBeNull();
  });

  it("FR-DB-REG-001 empty registry shows an empty state, not a table", async () => {
    renderWith(<ToolsView />, stubSource({ listTools: async () => [] }));
    await waitFor(() => expect(screen.queryByRole("table")).toBeNull());
    expect(screen.getByRole("heading", { name: /Tools/ })).toBeInTheDocument();
  });
});

describe("NFR-DB-006 untrusted text is rendered as text", () => {
  const payload = '<img src=x onerror="alert(1)"><script>alert(1)</script><b>bold</b>';

  it("NFR-DB-006 markup in an agent description is shown literally and creates no elements", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent({ description: payload })] }));
    const d = await open("ag1");
    expect(d.getByText(payload)).toBeInTheDocument();
    const detail = screen.getByTestId("detail");
    expect(detail.querySelector("img, script, b")).toBeNull();
  });

  it("NFR-DB-006 markup in skill and tool descriptions is shown literally", async () => {
    const { unmount } = renderWith(<SkillsView />, stubSource({ listSkills: async () => [skill({ description: payload })] }));
    let d = await open("sk1");
    expect(d.getByText(payload)).toBeInTheDocument();
    expect(screen.getByTestId("detail").querySelector("img, script, b")).toBeNull();
    unmount();
    renderWith(<ToolsView />, stubSource({ listTools: async () => [tool({ description: payload })] }));
    d = await open("t1");
    expect(d.getByText(payload)).toBeInTheDocument();
    expect(screen.getByTestId("detail").querySelector("img, script, b")).toBeNull();
  });

  it("NFR-DB-006 markup in a name is shown literally in the list", async () => {
    renderWith(<AgentsView />, stubSource({ listAgents: async () => [agent({ name: "<i>x</i>" })] }));
    const row = (await screen.findByRole("button", { name: "ag1" })).closest("tr")!;
    expect(row).toHaveTextContent("<i>x</i>");
    expect(row.querySelector("i")).toBeNull();
  });
});
