// FICTIONAL MOCK GRAPH DOCUMENTS. Node and edge ids live only here (static check).
const P = { provenance: "mock" } as const;
const n = (id: string, label: string, node_type: string, attributes: Record<string, string | number | boolean> = {}, extra: Record<string, unknown> = {}) =>
  ({ id, label, node_type, attributes, ...extra });
const e = (from: string, to: string, relation: string) => ({ id: `${from}>${to}`, from, to, relation });

// idea -> plot -> scene -> shot -> production, one-to-many, many-to-one, and a revision loop (scene-2 revises plot-1).
export const creativeFlow = {
  id: "cf-sample-1", kind: "creative-flow", title: "Sample story pipeline (fictional)", ...P,
  constraints: { acyclic: false },
  stage_order: ["idea", "plot", "scene", "shot", "production"],
  nodes: [
    n("idea-1", "A fictional idea", "idea", { synopsis: "A lighthouse keeper finds a message." }, { artifact_refs: [{ entity_type: "artifact", entity_id: "art-sample-1" }] }),
    n("plot-1", "Plot: the message", "plot", { tone: "quiet" }),
    n("plot-2", "Plot: the storm", "plot", { tone: "tense" }),
    n("scene-1", "Scene: the tower", "scene", { location: "tower" }),
    n("scene-2", "Scene: the cellar", "scene", { location: "cellar" }),
    n("scene-3", "Scene: the harbor", "scene", { location: "harbor" }),
    n("shot-1", "Shot 1", "shot", { lens: 35 }),
    n("shot-2", "Shot 2", "shot", { lens: 50 }),
    n("shot-3", "Shot 3", "shot", { lens: 85 }),
    n("shot-4", "Shot 4", "shot", { lens: 24 }),
    n("prod-1", "Production: sample cut", "production", { final: false }),
  ],
  edges: [
    e("idea-1", "plot-1", "develops"), e("idea-1", "plot-2", "develops"),
    e("plot-1", "scene-1", "contains"), e("plot-1", "scene-2", "contains"), e("plot-2", "scene-3", "contains"),
    e("scene-1", "shot-1", "covered_by"), e("scene-2", "shot-2", "covered_by"), e("scene-2", "shot-3", "covered_by"), e("scene-3", "shot-4", "covered_by"),
    e("shot-1", "prod-1", "assembled_into"), e("shot-2", "prod-1", "assembled_into"), e("shot-3", "prod-1", "assembled_into"), e("shot-4", "prod-1", "assembled_into"),
    e("scene-2", "plot-1", "revises"),
  ],
};

// A second, non-creative document: different node types and relations, no code change needed (FR-DB-CRG-001.5).
export const supplyChain = {
  id: "gd-sample-2", kind: "supply-chain", title: "Sample supply chain (fictional)", ...P,
  constraints: { acyclic: true },
  nodes: [
    n("sup-1", "Supplier one", "supplier"), n("sup-2", "Supplier two", "supplier"),
    n("wh-1", "Warehouse", "warehouse", { capacity: 400 }),
    n("store-1", "Store north", "store"), n("store-2", "Store south", "store"),
  ],
  edges: [e("sup-1", "wh-1", "ships_to"), e("sup-2", "wh-1", "ships_to"), e("wh-1", "store-1", "ships_to"), e("wh-1", "store-2", "ships_to")],
};
