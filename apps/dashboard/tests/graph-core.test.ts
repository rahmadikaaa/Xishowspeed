import { describe, expect, it } from "vitest";
import { layoutGraph, reach, validateGraph } from "@/graph-core/graph";
import type { GraphDocument } from "@/model/graph";
import { shuffled } from "./helpers/plan-builders";

const g = (nodes: string[], edges: [string, string][], extra: Partial<GraphDocument> = {}): GraphDocument => ({
  id: "g", kind: "k", title: "g", provenance: "mock", constraints: { acyclic: true },
  nodes: nodes.map((id) => ({ id, label: id, node_type: "t", attributes: {} })),
  edges: edges.map(([from, to]) => ({ id: `${from}-${to}`, from, to })), ...extra,
});
const cols = (l: ReturnType<typeof layoutGraph>) => l.columns.map((c) => c.map((n) => n.id));

describe("FR-DB-EXG-004 graph validation", () => {
  it("FR-DB-EXG-004.1 reports duplicate node ids", () => {
    expect(validateGraph(g(["a", "a"], []))[0]).toMatchObject({ code: "duplicate_node_id", ids: ["a"] });
  });
  it("FR-DB-EXG-004.1 reports an edge to an unknown node with the ids", () => {
    expect(validateGraph(g(["a"], [["a", "ghost"]]))[0]).toMatchObject({ code: "unknown_endpoint", ids: ["a-ghost", "ghost"] });
  });
  it("FR-DB-EXG-004.1 / FR-DB-CRG-003 a cycle is an error when acyclic is true, accepted when false", () => {
    const edges: [string, string][] = [["a", "b"], ["b", "a"]];
    expect(validateGraph(g(["a", "b"], edges))[0]).toMatchObject({ code: "cycle", ids: ["a", "b"] });
    expect(validateGraph(g(["a", "b"], edges, { constraints: { acyclic: false } }))).toEqual([]);
    expect(validateGraph(g(["a"], [["a", "a"]]))[0].code).toBe("cycle");
  });
  it("a valid graph has no findings", () => {
    expect(validateGraph(g(["a", "b"], [["a", "b"]]))).toEqual([]);
  });
});

describe("FR-DB-EXG-002 / FR-DB-CRG-003 layout", () => {
  it("FR-DB-EXG-002.1 diamond: every edge points to a later layer", () => {
    const l = layoutGraph(g(["a", "b", "c", "d"], [["a", "b"], ["a", "c"], ["b", "d"], ["c", "d"]]));
    expect(cols(l)).toEqual([["a"], ["b", "c"], ["d"]]);
  });
  it("uses the longest path, so a shortcut edge does not pull a node left", () => {
    const l = layoutGraph(g(["a", "b", "c"], [["a", "b"], ["b", "c"], ["a", "c"]]));
    expect(cols(l)).toEqual([["a"], ["b"], ["c"]]);
  });
  it("one-to-many and many-to-one", () => {
    const l = layoutGraph(g(["i", "p1", "p2", "z"], [["i", "p1"], ["i", "p2"], ["p1", "z"], ["p2", "z"]]));
    expect(cols(l)).toEqual([["i"], ["p1", "p2"], ["z"]]);
  });
  it("FR-DB-EXG-002.1 order within a layer is sort_key then id", () => {
    const d = g(["a", "x", "y", "z"], [["a", "x"], ["a", "y"], ["a", "z"]]);
    d.nodes.find((n) => n.id === "z")!.sort_key = 1;
    d.nodes.find((n) => n.id === "x")!.sort_key = 2;
    expect(cols(layoutGraph(d))[1]).toEqual(["z", "x", "y"]);
  });
  it("FR-DB-CRG-003.2 a revision loop is a back edge: drawn styled, excluded from layering, no error", () => {
    const d = g(["a", "b", "c"], [["a", "b"], ["b", "c"], ["c", "a"]], { constraints: { acyclic: false } });
    const l = layoutGraph(d);
    expect([...l.backEdges]).toEqual(["c-a"]);
    expect(cols(l)).toEqual([["a"], ["b"], ["c"]]);
  });
  it("FR-DB-CRG-001.3 stage_order sets the layer for listed types; a type missing from it uses its topological layer", () => {
    const d = g(["i", "s", "x"], [["i", "s"], ["s", "x"]], { stage_order: ["scene", "idea"] });
    d.nodes[0].node_type = "idea"; d.nodes[1].node_type = "scene"; d.nodes[2].node_type = "unlisted";
    const l = layoutGraph(d);
    expect(l.column.get("s")).toBeLessThan(l.column.get("i")!);
    expect(l.column.get("x")).toBeDefined();
  });
  it("NFR-DB-003 identical layout for shuffled input", () => {
    const d = g(["a", "b", "c", "d", "e"], [["a", "b"], ["a", "c"], ["b", "d"], ["c", "d"], ["d", "e"], ["e", "b"]], { constraints: { acyclic: false } });
    const s = { ...d, nodes: shuffled(d.nodes), edges: shuffled(d.edges) };
    expect(cols(layoutGraph(s))).toEqual(cols(layoutGraph(d)));
    expect([...layoutGraph(s).backEdges]).toEqual([...layoutGraph(d).backEdges]);
  });
  it("graph-core has no execution or creative vocabulary", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(`${import.meta.dirname}/../src/graph-core/graph.ts`, "utf8");
    expect(src).not.toMatch(/workflow|step|creative|idea|scene|shot/i);
  });
});

describe("FR-DB-EXG-002.2 reach", () => {
  it("transitive upstream and downstream, cycle-safe", () => {
    const d = g(["a", "b", "c", "d"], [["a", "b"], ["b", "c"], ["c", "b"], ["c", "d"]], { constraints: { acyclic: false } });
    expect([...reach(d, "b", "downstream")].sort()).toEqual(["c", "d"]);
    expect([...reach(d, "c", "upstream")].sort()).toEqual(["a", "b"]);
  });
});