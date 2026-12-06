"use client";
import { useState, type ReactNode } from "react";
import type { GraphDocument, GraphNode } from "@/model/graph";
import { GraphCanvas, GraphLegend } from "./GraphCanvas";
import { GraphTextView } from "./GraphTextView";
import { validateGraph } from "./graph";

export interface PanelProps {
  doc: GraphDocument;
  badge?: (n: GraphNode) => string | undefined;
  /** Renders the feature-specific inspector for the selected node. */
  inspector: (node: GraphNode, select: (id: string | null) => void) => ReactNode;
}

/**
 * Validates, then draws. Any finding gives an error state listing the findings and nothing is drawn
 * (FR-DB-EXG-004.2). Used by both graph views; it holds no view-specific logic.
 */
export function GraphPanel({ doc, badge, inspector }: PanelProps) {
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState(false);
  const findings = validateGraph(doc);
  if (findings.length) {
    return (
      <div role="alert" className="rounded border border-red-400 bg-red-50 p-3 text-sm text-red-900" data-testid="graph-invalid">
        <p className="font-semibold">This graph is invalid and is not drawn.</p>
        <ul className="list-disc pl-5">{findings.map((f) => <li key={f.code + f.ids.join()}>{f.message} [{f.ids.join(", ")}]</li>)}</ul>
      </div>
    );
  }
  const node = sel ? doc.nodes.find((n) => n.id === sel) : undefined;
  return (
    <div>
      <div className="mb-2 flex items-center gap-3">
        <GraphLegend />
        <button type="button" className="rounded border px-2 py-0.5 text-sm" aria-pressed={text} onClick={() => setText((t) => !t)}>
          {text ? "Show diagram" : "Show as text"}
        </button>
        {sel && <button type="button" className="rounded border px-2 py-0.5 text-sm" onClick={() => setSel(null)}>Clear selection</button>}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        {text ? (
          <GraphTextView doc={doc} badge={(id) => { const n = doc.nodes.find((x) => x.id === id); return n ? badge?.(n) : undefined; }} />
        ) : (
          <GraphCanvas doc={doc} selectedId={sel} onSelect={setSel} badge={badge} />
        )}
        <aside aria-label="Inspector" aria-live="polite" className="rounded border p-3">
          {node ? inspector(node, setSel) : <p className="text-sm text-gray-600">Select a node to inspect it. Press Escape to clear.</p>}
        </aside>
      </div>
    </div>
  );
}