import { PROVENANCES, readRef, type Provenance, type Ref } from "./common";
import { parseWith, Reader } from "./validate";

// GraphDocument (design §4.4). `kind`, `node_type` and `relation` are free strings. No coordinates are stored.

export interface GraphNode {
  id: string;
  label: string;
  node_type: string;
  status?: string;
  attributes: Record<string, string | number | boolean>;
  artifact_refs?: Ref[];
  sort_key?: number;
}
export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  relation?: string;
}
export interface GraphDocument {
  id: string;
  kind: string;
  title: string;
  provenance: Provenance;
  constraints: { acyclic: boolean };
  stage_order?: string[];
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const readGraphDocument = (r: Reader): GraphDocument => ({
  id: r.str("id"),
  kind: r.str("kind"),
  title: r.str("title"),
  provenance: r.oneOf("provenance", PROVENANCES),
  constraints: r.reqObj("constraints", (c) => ({ acyclic: c.bool("acyclic") })),
  stage_order: r.has("stage_order") ? r.strArray("stage_order") : undefined,
  nodes: r.list("nodes", (n) => ({
    id: n.str("id"),
    label: n.str("label"),
    node_type: n.str("node_type"),
    status: n.optStr("status"),
    attributes: n.primitives("attributes"),
    artifact_refs: n.has("artifact_refs") ? n.list("artifact_refs", readRef) : undefined,
    sort_key: n.optNum("sort_key"),
  })),
  edges: r.list("edges", (e) => ({
    id: e.str("id"),
    from: e.str("from"),
    to: e.str("to"),
    relation: e.optStr("relation"),
  })),
});

export const parseGraphDocument = (raw: unknown) => parseWith(raw, readGraphDocument, "graph document");
