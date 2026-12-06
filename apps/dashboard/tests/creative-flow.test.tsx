import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";
import { createMockAdapter } from "@/data/mock-adapter";
import { CreativeFlowView } from "@/features/creative-flow/CreativeFlowView";

const MARKUP = '<img src=x onerror="alert(1)"><b>bold</b>';
const node = (id: string) => document.querySelector(`[data-node="${id}"]`)!;

describe("T-23 Creative flow view", () => {
  it("FR-DB-CRG-001 draws idea→plot→scene→shot→production with the MOCK label", async () => {
    renderWith(<CreativeFlowView />);
    expect(await screen.findByTestId("graph-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("mock-notice")).toHaveTextContent("MOCK DATA");
    for (const id of ["idea-1", "plot-1", "scene-1", "shot-1", "prod-1"]) expect(node(id)).not.toBeNull();
    expect(node("idea-1")).toHaveAttribute("aria-label", expect.stringContaining("idea"));
    expect(node("prod-1")).toHaveAttribute("aria-label", expect.stringContaining("production"));
  });

  it("FR-DB-CRG-002 one idea links to several plots", async () => {
    renderWith(<CreativeFlowView />);
    await screen.findByTestId("graph-canvas");
    expect(document.querySelector('[data-edge="idea-1>plot-1"]')).not.toBeNull();
    expect(document.querySelector('[data-edge="idea-1>plot-2"]')).not.toBeNull();
    fireEvent.click(node("idea-1"));
    const inspector = await screen.findByTestId("flow-inspector");
    expect(within(inspector).getByRole("button", { name: "Plot: the message" })).toBeInTheDocument();
    expect(within(inspector).getByRole("button", { name: "Plot: the storm" })).toBeInTheDocument();
  });

  it("FR-DB-CRG-002 revision loop is a back edge and not an error", async () => {
    renderWith(<CreativeFlowView />);
    await screen.findByTestId("graph-canvas");
    expect(screen.queryByTestId("graph-invalid")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.querySelector('[data-edge="scene-2>plot-1"]')).toHaveAttribute("data-back-edge", "true");
    expect(document.querySelector('[data-edge="idea-1>plot-1"]')).not.toHaveAttribute("data-back-edge");
    expect(screen.getByText(/Acyclic: false/)).toBeInTheDocument();
  });

  it("FR-DB-CRG-003 artifact refs show as unresolved when artifact read is unavailable", async () => {
    renderWith(<CreativeFlowView />);
    await screen.findByTestId("graph-canvas");
    fireEvent.click(node("idea-1"));
    expect(await screen.findByText(/artifact:art-sample-1/)).toHaveTextContent("(unresolved)");
  });

  it("NFR-DB-006 markup in labels and attributes is shown as text", async () => {
    const base = createMockAdapter();
    const [doc] = await base.listCreativeGraphs!();
    const bad = {
      ...doc,
      nodes: doc.nodes.map((n) => (n.id === "idea-1" ? { ...n, label: MARKUP, attributes: { note: MARKUP } } : n)),
    };
    const { container } = renderWith(<CreativeFlowView />, { ...base, listCreativeGraphs: async () => [bad] });
    await screen.findByTestId("graph-canvas");
    fireEvent.click(node("idea-1"));
    const inspector = await screen.findByTestId("flow-inspector");
    expect(inspector).toHaveTextContent(MARKUP);
    expect(container.querySelector("img, b")).toBeNull();
  });

  it("FR-DB-CRG-001 runtime adapter shows creative flow data not available (G-06)", async () => {
    renderWith(<CreativeFlowView />, stubSource());
    expect(await screen.findByTestId("unavailable")).toHaveTextContent("not available from the current source (G-06)");
    expect(screen.queryByTestId("graph-canvas")).toBeNull();
  });
});
