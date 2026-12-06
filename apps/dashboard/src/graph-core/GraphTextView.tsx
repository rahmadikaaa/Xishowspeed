import type { GraphDocument } from "@/model/graph";
import { neighbours } from "./graph";

/** Text alternative: every node with its status and relations (NFR-DB-005.3). */
export function GraphTextView({ doc, badge }: { doc: GraphDocument; badge?: (id: string) => string | undefined }) {
  return (
    <ul aria-label="Graph as text" className="space-y-2 text-sm" data-testid="graph-text">
      {[...doc.nodes].sort((a, b) => (a.sort_key ?? Infinity) - (b.sort_key ?? Infinity) || a.id.localeCompare(b.id)).map((n) => {
        const { incoming, outgoing } = neighbours(doc, n.id);
        return (
          <li key={n.id}>
            <strong>{n.label}</strong> ({n.id}, {n.node_type}{n.status ? `, ${n.status}` : ""}{badge?.(n.id) ? `, ${badge(n.id)}` : ""})
            <div>Receives from: {incoming.length ? incoming.map((x) => `${x.node?.label ?? x.edge.from}${x.edge.relation ? ` [${x.edge.relation}]` : ""}`).join("; ") : "none"}</div>
            <div>Leads to: {outgoing.length ? outgoing.map((x) => `${x.node?.label ?? x.edge.to}${x.edge.relation ? ` [${x.edge.relation}]` : ""}`).join("; ") : "none"}</div>
          </li>
        );
      })}
    </ul>
  );
}