import type { GraphDocument, GraphEdge, GraphNode } from "@/model/graph";
import { findCycles } from "@/util/cycles";

// graph-core knows only GraphDocument. No view-specific vocabulary (design §10.1).

export interface Finding { code: "duplicate_node_id" | "duplicate_edge_id" | "unknown_endpoint" | "cycle"; ids: string[]; message: string }

/** Duplicate ids, edges to unknown nodes, and a cycle when `constraints.acyclic` (FR-DB-EXG-004.1). */
export function validateGraph(doc: GraphDocument): Finding[] {
  const out: Finding[] = [];
  const nodeIds = new Set<string>();
  for (const n of doc.nodes) {
    if (nodeIds.has(n.id)) out.push({ code: "duplicate_node_id", ids: [n.id], message: `Duplicate node id ${n.id}` });
    nodeIds.add(n.id);
  }
  const edgeIds = new Set<string>();
  for (const e of doc.edges) {
    if (edgeIds.has(e.id)) out.push({ code: "duplicate_edge_id", ids: [e.id], message: `Duplicate edge id ${e.id}` });
    edgeIds.add(e.id);
    const missing = [e.from, e.to].filter((x) => !nodeIds.has(x));
    if (missing.length) out.push({ code: "unknown_endpoint", ids: [e.id, ...[...new Set(missing)].sort()], message: `Edge ${e.id} refers to unknown node ${[...new Set(missing)].sort().join(", ")}` });
  }
  if (doc.constraints.acyclic) {
    const edges = doc.edges.filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to)).map((e) => [e.from, e.to] as [string, string]);
    for (const c of findCycles([...nodeIds], edges)) out.push({ code: "cycle", ids: c, message: `Cycle through ${c.join(", ")} (document declares acyclic)` });
  }
  return out.sort((a, b) => a.code.localeCompare(b.code) || a.ids.join().localeCompare(b.ids.join()));
}

export interface LaidOutGraph {
  /** Columns in order. Each holds its nodes in display order. */
  columns: GraphNode[][];
  column: Map<string, number>;
  row: Map<string, number>;
  /** Edges that close a cycle. Excluded from layering and drawn distinctly. */
  backEdges: Set<string>;
}

const byOrder = (a: GraphNode, b: GraphNode) =>
  (a.sort_key ?? Infinity) - (b.sort_key ?? Infinity) || a.id.localeCompare(b.id);

/** Deterministic layering by longest path (design §10.3). Independent of input order. */
export function layoutGraph(doc: GraphDocument): LaidOutGraph {
  const nodes = [...doc.nodes].sort(byOrder);
  const known = new Set(nodes.map((n) => n.id));
  const edges = [...doc.edges].filter((e) => known.has(e.from) && known.has(e.to)).sort((a, b) => a.id.localeCompare(b.id));
  const rank = new Map(nodes.map((n, i) => [n.id, i]));
  const out = new Map<string, GraphEdge[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) out.get(e.from)!.push(e);
  for (const l of out.values()) l.sort((a, b) => rank.get(a.to)! - rank.get(b.to)! || a.id.localeCompare(b.id));

  // Back edges: iterative DFS, an edge into a node on the current path closes a cycle.
  const backEdges = new Set<string>();
  const state = new Map<string, 0 | 1 | 2>();
  for (const root of nodes) {
    if (state.has(root.id)) continue;
    const stack: [string, number][] = [[root.id, 0]];
    state.set(root.id, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const es = out.get(top[0])!;
      if (top[1] < es.length) {
        const e = es[top[1]++];
        const s = state.get(e.to);
        if (s === 1) backEdges.add(e.id);
        else if (s === undefined) {
          state.set(e.to, 1);
          stack.push([e.to, 0]);
        }
      } else {
        state.set(top[0], 2);
        stack.pop();
      }
    }
  }

  // Longest-path layers over the remaining DAG (Kahn order).
  const dag = edges.filter((e) => !backEdges.has(e.id));
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of dag) indeg.set(e.to, indeg.get(e.to)! + 1);
  const layer = new Map(nodes.map((n) => [n.id, 0]));
  const queue = nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  while (queue.length) {
    const v = queue.shift()!;
    for (const e of dag.filter((x) => x.from === v)) {
      layer.set(e.to, Math.max(layer.get(e.to)!, layer.get(v)! + 1));
      indeg.set(e.to, indeg.get(e.to)! - 1);
      if (indeg.get(e.to) === 0) queue.push(e.to);
    }
  }
  // Listed node types take their stage index. Unlisted types keep the topological layer.
  const stages = doc.stage_order ?? [];
  const finalLayer = new Map(nodes.map((n) => {
    const s = stages.indexOf(n.node_type);
    return [n.id, s >= 0 ? s : layer.get(n.id)!] as const;
  }));
  const keys = [...new Set(finalLayer.values())].sort((a, b) => a - b);
  const columns: GraphNode[][] = keys.map((k) => nodes.filter((n) => finalLayer.get(n.id) === k));
  const column = new Map<string, number>();
  const row = new Map<string, number>();
  columns.forEach((col, ci) => col.forEach((n, ri) => { column.set(n.id, ci); row.set(n.id, ri); }));
  return { columns, column, row, backEdges };
}

/** Transitive neighbours in one direction. Cycle-safe (FR-DB-EXG-002.2). */
export function reach(doc: GraphDocument, id: string, dir: "upstream" | "downstream"): Set<string> {
  const next = new Map<string, string[]>();
  for (const e of doc.edges) {
    const [a, b] = dir === "downstream" ? [e.from, e.to] : [e.to, e.from];
    next.set(a, [...(next.get(a) ?? []), b]);
  }
  const seen = new Set<string>();
  const stack = [...(next.get(id) ?? [])];
  while (stack.length) {
    const v = stack.pop()!;
    if (seen.has(v)) continue;
    seen.add(v);
    stack.push(...(next.get(v) ?? []));
  }
  seen.delete(id);
  return seen;
}

/** Direct neighbours with their edge, sorted by node id then edge id. */
export function neighbours(doc: GraphDocument, id: string) {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const incoming = doc.edges.filter((e) => e.to === id).sort((a, b) => a.id.localeCompare(b.id)).map((e) => ({ edge: e, node: byId.get(e.from) }));
  const outgoing = doc.edges.filter((e) => e.from === id).sort((a, b) => a.id.localeCompare(b.id)).map((e) => ({ edge: e, node: byId.get(e.to) }));
  return { incoming, outgoing };
}