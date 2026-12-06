"use client";
import { useState } from "react";
import { GraphPanel } from "@/graph-core/GraphPanel";
import { neighbours } from "@/graph-core/graph";
import type { GraphDocument, GraphNode } from "@/model/graph";
import { Async } from "@/ui/Async";
import { useDashboard } from "@/ui/DashboardContext";
import { Field } from "@/ui/Field";
import { MockNotice } from "@/ui/MockNotice";
import { StateView } from "@/ui/StateView";
import { useAsync } from "@/ui/useAsync";

/** View 2: Creative Flow Graph (FR-DB-CRG-*). Own route and module. It imports nothing from execution-graph. */
export function CreativeFlowView() {
  const { source } = useDashboard();
  const docs = useAsync(async () => (source.listCreativeGraphs ? source.listCreativeGraphs() : []), [source.id]);
  const [pick, setPick] = useState<string | null>(null);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Creative flows <MockNotice records={docs.data ?? []} /></h1>
      {!source.capabilities.creativeGraph ? (
        <StateView kind="unavailable" what="Creative flow data" gap="G-06" />
      ) : (
        <Async state={docs} what="creative flow documents" isEmpty={(d) => d.length === 0}>
          {(list) => {
            const doc = list.find((d) => d.id === pick) ?? list[0];
            return (
              <>
                <label className="mb-2 block text-sm">
                  Document{" "}
                  <select className="rounded border px-1" value={doc.id} onChange={(e) => setPick(e.target.value)}>
                    {list.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                  </select>
                </label>
                <p className="mb-2 text-sm">
                  Kind: {doc.kind}. Acyclic: {String(doc.constraints.acyclic)}. Provenance: {doc.provenance}.
                </p>
                <GraphPanel key={doc.id} doc={doc} inspector={(n, select) => <FlowNodeInspector node={n} doc={doc} select={select} artifactRead={source.capabilities.artifactRead} />} />
              </>
            );
          }}
        </Async>
      )}
    </section>
  );
}

/** Sections come from the node's own data. No type-specific code. */
function FlowNodeInspector({ node, doc, select, artifactRead }: {
  node: GraphNode; doc: GraphDocument; select: (id: string | null) => void; artifactRead: boolean;
}) {
  const { incoming, outgoing } = neighbours(doc, node.id);
  const rel = (items: typeof incoming, other: "from" | "to") => items.length === 0 ? <span>none</span> : (
    <ul>{items.map((x) => (
      <li key={x.edge.id}>
        {x.edge.relation ? <span>[{x.edge.relation}] </span> : null}
        <button type="button" className="underline" onClick={() => select(x.edge[other])}>{x.node?.label ?? x.edge[other]}</button>
      </li>
    ))}</ul>
  );
  return (
    <div data-testid="flow-inspector">
      <h2 className="font-semibold">{node.label}</h2>
      <dl>
        <Field label="Id">{node.id}</Field>
        <Field label="Type">{node.node_type}</Field>
        {node.status && <Field label="Status">{node.status}</Field>}
        <Field label="Provenance">{doc.provenance}</Field>
        {Object.keys(node.attributes).length === 0 ? <Field label="Attributes">none</Field> : Object.entries(node.attributes).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => <Field key={k} label={k}>{String(v)}</Field>)}
        <Field label="Incoming">{rel(incoming, "from")}</Field>
        <Field label="Outgoing">{rel(outgoing, "to")}</Field>
        <Field label="Artifacts">
          {node.artifact_refs?.length ? (
            <ul>{node.artifact_refs.map((a) => <li key={a.entity_type + a.entity_id}>{a.entity_type}:{a.entity_id} {artifactRead ? "" : "(unresolved)"}</li>)}</ul>
          ) : "none"}
        </Field>
      </dl>
    </div>
  );
}