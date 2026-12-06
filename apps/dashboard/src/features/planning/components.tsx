import type { ReactNode } from "react";
import { formatAxis, toAxis } from "@/logic/schedule";
import {
  TASK_STATE_LABEL, checklist, childrenOf, estimateLabel, milestoneStatuses,
  type DataProblem, type ItemProgress,
} from "@/logic/plan";
import type { PlanDocument, ProgressRecord } from "@/model/plan";
import { EVIDENCE_LABEL, type EvidenceResult } from "./evidence";

/** Estimated and verified side by side, always with both labels. No combined percentage (FR-DB-PRG-002.4). */
export function ProgressPair({ p }: { p: ItemProgress }) {
  return (
    <span className="inline-flex gap-4 text-sm" data-testid={`pair-${p.itemId}`}>
      <span>
        <span className="text-gray-600">Estimated (declared): </span>
        <span data-testid="estimated">{p.estimatedPercent === null ? "unknown" : `${p.estimatedPercent}%`}</span>
      </span>
      <span>
        <span className="text-gray-600">Verified (evidenced): </span>
        <span data-testid="verified">
          {p.kind === "task"
            ? p.taskState === "verified" ? "verified" : p.taskState === "cancelled" ? "cancelled" : "not verified"
            : p.noWorkItems ? "no work items" : `${p.verified} of ${p.total} tasks`}
        </span>
      </span>
    </span>
  );
}

export function ProgressTree({ doc, progress }: { doc: PlanDocument; progress: ItemProgress[] }) {
  const kids = childrenOf(doc);
  const prog = new Map(progress.map((p) => [p.itemId, p]));
  const ids = new Set(doc.items.map((i) => i.id));
  const roots = doc.items.filter((i) => !i.parent_id || !ids.has(i.parent_id)).sort((a, b) => a.id.localeCompare(b.id));
  const seen = new Set<string>();
  const node = (id: string): ReactNode => {
    if (seen.has(id)) return null;
    seen.add(id);
    const i = doc.items.find((x) => x.id === id)!;
    const p = prog.get(id)!;
    return (
      <li key={id} className="my-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-xs uppercase text-gray-500">{i.kind}</span>
          <span className="font-medium">{i.title}</span>
          {i.kind !== "milestone" && <ProgressPair p={p} />}
          {i.kind !== "milestone" && <span className="text-xs text-gray-600">Estimate: {estimateLabel(i.estimate)}</span>}
          {i.fictional && <span className="text-xs text-amber-800">fictional</span>}
        </div>
        {(kids.get(id)?.length ?? 0) > 0 && <ul className="ml-5 border-l pl-3">{kids.get(id)!.filter((c) => c.kind !== "milestone").map((c) => node(c.id))}</ul>}
      </li>
    );
  };
  return <ul data-testid="progress-tree">{roots.map((r) => node(r.id))}</ul>;
}

export function Checklist({ doc, records, evidence }: { doc: PlanDocument; records: ProgressRecord[]; evidence: Map<string, EvidenceResult[]> }) {
  const rows = checklist(doc, records);
  if (rows.length === 0) return <p className="text-sm">No plan tasks.</p>;
  return (
    <table className="w-full text-left text-sm" data-testid="checklist">
      <thead><tr><th>Task</th><th>Requirement refs</th><th>Verification</th><th>Estimated (declared)</th><th>Estimate</th><th>Evidence</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.itemId}>
            <td>{r.title} <span className="text-xs text-gray-500">({r.itemId})</span></td>
            <td>
              {r.untraced ? <strong className="text-red-800">untraced</strong> : r.requirementRefs.map((ref) => (
                <span key={ref} className="mr-2">{ref}{r.invalidRefs.includes(ref) ? <strong className="text-red-800"> (invalid reference)</strong> : null}</span>
              ))}
            </td>
            <td>{TASK_STATE_LABEL[r.state]}</td>
            <td>{r.estimatedPercent === null ? "unknown" : `${r.estimatedPercent}%`}</td>
            <td>{estimateLabel(r.estimate)}</td>
            <td>{(evidence.get(r.itemId) ?? []).map((e) => <div key={e.ref.entity_id}>{EVIDENCE_LABEL[e.status]}</div>)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MilestoneList({ doc, records }: { doc: PlanDocument; records: ProgressRecord[] }) {
  const ms = milestoneStatuses(doc, records);
  const title = new Map(doc.items.map((i) => [i.id, i.title]));
  if (ms.length === 0) return <p className="text-sm">No milestones.</p>;
  return (
    <ul data-testid="milestones" className="space-y-1 text-sm">
      {ms.map((m) => (
        <li key={m.itemId}>
          <strong>{title.get(m.itemId)}</strong>{" "}
          <span data-testid={`ms-${m.itemId}`}>{m.noGates ? "no gates defined" : m.reached ? "reached" : "not reached"}</span>
          {m.target !== undefined && <span className="text-gray-600"> target {formatAxis(toAxis(m.target, doc.anchor), doc.anchor)}</span>}
          {!m.noGates && (
            <ul className="ml-5 list-disc">
              {m.gates.map((g) => <li key={g.id}>{g.title ?? g.id}: {g.verified ? "verified" : "not verified"}</li>)}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

export function DataProblems({ problems }: { problems: DataProblem[] }) {
  if (problems.length === 0) return null;
  return (
    <div role="alert" className="mb-3 rounded border border-amber-500 bg-amber-50 p-3 text-sm" data-testid="data-problems">
      <p className="font-semibold">Data problems in the plan ({problems.length}). They are listed, not dropped.</p>
      <ul className="list-disc pl-5">{problems.map((p) => <li key={p.code + p.ids.join()}>{p.message} [{p.ids.join(", ")}]</li>)}</ul>
    </div>
  );
}

/** Shown on a source without plan data. Missing plan data is never filled from mock (FR-DB-MOK-002.3). */
export function NoPlanData({ available }: { available: boolean }) {
  return (
    <p className="rounded border border-dashed p-3 text-sm" data-testid="no-plan-data">
      No plan data.{" "}
      {available ? "The plan source holds no plan." : "Plan data is not available from the current source (G-05). A plan source needs owner approval (OD-DB-03)."}
    </p>
  );
}