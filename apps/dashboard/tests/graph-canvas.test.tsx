import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { GraphCanvas } from "@/graph-core/GraphCanvas";
import { GraphPanel } from "@/graph-core/GraphPanel";
import { GraphTextView } from "@/graph-core/GraphTextView";
import type { GraphDocument } from "@/model/graph";

const g = (nodes: string[], edges: [string, string][], extra: Partial<GraphDocument> = {}): GraphDocument => ({
  id: "g", kind: "k", title: "g", provenance: "mock", constraints: { acyclic: true },
  nodes: nodes.map((id) => ({ id, label: id, node_type: "t", attributes: {} })),
  edges: edges.map(([from, to]) => ({ id: `${from}-${to}`, from, to, relation: "feeds" })), ...extra,
});
const chain = g(["a", "b", "c", "d"], [["a", "b"], ["b", "c"]]);
const roleOf = (id: string) => document.querySelector(`[data-node="${id}"]`)!.getAttribute("data-role");

function Harness({ doc }: { doc: GraphDocument }) {
  const [sel, setSel] = useState<string | null>(null);
  return <GraphCanvas doc={doc} selectedId={sel} onSelect={setSel} />;
}

describe("FR-DB-EXG-002 GraphCanvas", () => {
  it("FR-DB-EXG-002.1 selecting a node highlights transitive upstream and downstream with text cues", () => {
    const doc = g(["a", "b", "c", "d"], [["a", "b"], ["b", "c"], ["c", "d"]]);
    render(<Harness doc={doc} />);
    fireEvent.click(document.querySelector('[data-node="c"]')!);
    expect(roleOf("c")).toBe("selected");
    expect(roleOf("a")).toBe("upstream");
    expect(roleOf("b")).toBe("upstream");
    expect(roleOf("d")).toBe("downstream");
    expect(screen.getByLabelText(/^a, .*upstream$/)).toBeTruthy();
    expect(screen.getAllByText("↑ upstream")).toHaveLength(2);
  });
  it("NFR-DB-005 nodes are keyboard operable: Enter selects, Escape clears", () => {
    render(<Harness doc={chain} />);
    const b = document.querySelector('[data-node="b"]') as SVGElement;
    expect(b.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(b, { key: "Enter" });
    expect(roleOf("b")).toBe("selected");
    expect(roleOf("d")).toBeNull();
    fireEvent.keyDown(b, { key: "Escape" });
    expect(roleOf("b")).toBeNull();
    fireEvent.keyDown(b, { key: " " });
    expect(roleOf("b")).toBe("selected");
    fireEvent.keyDown(b, { key: " " });
    expect(roleOf("b")).toBeNull();
  });
  it("NFR-DB-006 a label containing markup is shown as text, never parsed", () => {
    const bad = g(["x"], []);
    bad.nodes[0].label = "<img src=x onerror=a()>";
    const { container } = render(<Harness doc={bad} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=a()>")).toBeTruthy();
  });
});

describe("NFR-DB-005.3 GraphTextView", () => {
  it("lists each node with its incoming and outgoing neighbours", () => {
    render(<GraphTextView doc={chain} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(items[1]).toHaveTextContent("Receives from: a [feeds]");
    expect(items[1]).toHaveTextContent("Leads to: c [feeds]");
    expect(items[3]).toHaveTextContent("Receives from: noneLeads to: none");
  });
  it("NFR-DB-006 shows markup labels as text", () => {
    const bad = g(["x"], []);
    bad.nodes[0].label = "<b>bold</b>";
    const { container } = render(<GraphTextView doc={bad} />);
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText("<b>bold</b>")).toBeTruthy();
  });
});

describe("FR-DB-CRG-001 GraphPanel", () => {
  it("an invalid graph shows an error listing findings and draws nothing", () => {
    const bad = g(["a", "b"], [["a", "b"], ["b", "a"], ["a", "ghost"]]);
    const { container } = render(<GraphPanel doc={bad} inspector={() => null} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Cycle through a, b");
    expect(alert).toHaveTextContent("unknown node ghost");
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("[data-node]")).toBeNull();
    expect(screen.queryByTestId("graph-text")).toBeNull();
  });
  it("a valid graph draws, and Clear selection resets highlights", () => {
    render(<GraphPanel doc={chain} inspector={(n) => <p>inspecting {n.id}</p>} />);
    fireEvent.click(document.querySelector('[data-node="b"]')!);
    expect(screen.getByText("inspecting b")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(roleOf("b")).toBeNull();
  });
});
