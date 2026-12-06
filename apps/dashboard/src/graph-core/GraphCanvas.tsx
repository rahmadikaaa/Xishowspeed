"use client";
import type { KeyboardEvent } from "react";
import type { GraphDocument, GraphNode } from "@/model/graph";
import { layoutGraph, reach } from "./graph";

const COL_W = 230, ROW_H = 84, NODE_W = 190, NODE_H = 52, PAD = 24;

export interface CanvasProps {
  doc: GraphDocument;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Extra text shown on a node (for example a derived display state). Never color alone. */
  badge?: (n: GraphNode) => string | undefined;
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Renders a laid-out GraphDocument as SVG. Knows nothing about what the nodes mean. All text is escaped by React. */
export function GraphCanvas({ doc, selectedId, onSelect, badge }: CanvasProps) {
  const lay = layoutGraph(doc);
  const up = selectedId ? reach(doc, selectedId, "upstream") : new Set<string>();
  const down = selectedId ? reach(doc, selectedId, "downstream") : new Set<string>();
  const pos = (id: string) => ({ x: PAD + (lay.column.get(id) ?? 0) * COL_W, y: PAD + (lay.row.get(id) ?? 0) * ROW_H });
  const width = PAD * 2 + lay.columns.length * COL_W;
  const height = PAD * 2 + Math.max(1, ...lay.columns.map((c) => c.length)) * ROW_H;
  const role = (id: string) => (id === selectedId ? "selected" : up.has(id) ? "upstream" : down.has(id) ? "downstream" : "");
  const key = (e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id === selectedId ? null : id);
    } else if (e.key === "Escape") onSelect(null);
  };
  const nodeIds = new Set(doc.nodes.map((n) => n.id));
  return (
    <div onKeyDown={(e) => e.key === "Escape" && onSelect(null)} className="overflow-auto rounded border bg-white">
      <svg role="group" aria-label={`Graph: ${doc.title}`} width={width} height={height} data-testid="graph-canvas">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#4b5563" />
          </marker>
        </defs>
        {[...doc.edges].sort((a, b) => a.id.localeCompare(b.id)).filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to)).map((e) => {
          const a = pos(e.from), b = pos(e.to);
          const back = lay.backEdges.has(e.id);
          const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2;
          const d = back
            ? `M${a.x + NODE_W / 2},${a.y + NODE_H} C${a.x + NODE_W / 2},${a.y + NODE_H + 40} ${b.x + NODE_W / 2},${b.y + NODE_H + 40} ${b.x + NODE_W / 2},${b.y + NODE_H}`
            : `M${x1},${y1} C${x1 + 50},${y1} ${x2 - 50},${y2} ${x2},${y2}`;
          return (
            <path key={e.id} d={d} fill="none" stroke={back ? "#b45309" : "#4b5563"} strokeWidth={1.5}
              strokeDasharray={back ? "5 4" : undefined} markerEnd="url(#arrow)" data-edge={e.id} data-back-edge={back || undefined}>
              <title>{`${e.from} → ${e.to}${e.relation ? ` (${e.relation})` : ""}${back ? " [back edge]" : ""}`}</title>
            </path>
          );
        })}
        {doc.nodes.map((n) => {
          const p = pos(n.id);
          const r = role(n.id);
          const extra = badge?.(n);
          const second = [n.node_type, n.status, extra].filter(Boolean).join(" · ");
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} role="button" tabIndex={0} aria-pressed={n.id === selectedId}
              aria-label={`${n.label}, ${second}${r ? `, ${r}` : ""}`} data-node={n.id} data-role={r || undefined}
              onClick={() => onSelect(n.id === selectedId ? null : n.id)} onKeyDown={(e) => key(e, n.id)} style={{ cursor: "pointer" }}>
              <rect width={NODE_W} height={NODE_H} rx={6}
                fill={r === "selected" ? "#dbeafe" : r === "upstream" ? "#ecfccb" : r === "downstream" ? "#fef3c7" : "#f9fafb"}
                stroke={r === "selected" ? "#1d4ed8" : "#6b7280"} strokeWidth={r === "selected" ? 3 : 1} strokeDasharray={r === "upstream" ? "2 2" : undefined} />
              <text x={8} y={20} fontSize={13} fontWeight={600}>{cut(n.label, 26)}</text>
              <text x={8} y={38} fontSize={11} fill="#374151">{cut(second, 30)}</text>
              {r && <text x={NODE_W - 6} y={13} fontSize={10} textAnchor="end" fill="#111827">{r === "selected" ? "● selected" : r === "upstream" ? "↑ upstream" : "↓ downstream"}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function GraphLegend() {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-gray-700" aria-label="Legend">
      <li>● selected</li>
      <li>↑ upstream (transitive)</li>
      <li>↓ downstream (transitive)</li>
      <li>solid arrow: edge, dashed arrow: back edge (closes a cycle)</li>
    </ul>
  );
}