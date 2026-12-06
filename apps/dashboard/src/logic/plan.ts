import type { ItemKind, PlanDocument, PlanItem, ProgressRecord } from "@/model/plan";
import { findCycles } from "@/util/cycles";

// Pure planning logic (FR-DB-PLN-001, FR-DB-PRG-001..003). No defaults are supplied: absent data stays absent.

export type ProblemCode =
  | "duplicate_id" | "unresolved_parent" | "parent_cycle" | "invalid_nesting"
  | "unresolved_dependency" | "invalid_dependency_kind" | "dependency_cycle"
  | "unresolved_gate" | "unresolved_progress_item";
export interface DataProblem { code: ProblemCode; ids: string[]; message: string }

const PARENT_KIND: Record<ItemKind, ItemKind | null> = { operation: null, phase: "operation", task: "phase", milestone: "phase" };
const DEP_KINDS: ItemKind[] = ["task", "phase", "milestone"];

export function validatePlan(doc: PlanDocument, records: ProgressRecord[] = []): DataProblem[] {
  const out: DataProblem[] = [];
  const add = (code: ProblemCode, ids: string[], message: string) => out.push({ code, ids: [...ids].sort(), message });
  const byId = new Map<string, PlanItem>();
  const dups = new Set<string>();
  for (const i of doc.items) {
    if (byId.has(i.id)) dups.add(i.id);
    else byId.set(i.id, i);
  }
  for (const d of [...dups].sort()) add("duplicate_id", [d], `Item id ${d} is used more than once`);
  for (const i of [...doc.items].sort((a, b) => a.id.localeCompare(b.id))) {
    const want = PARENT_KIND[i.kind];
    if (i.parent_id === undefined) {
      if (want) add("invalid_nesting", [i.id], `${i.kind} ${i.id} has no parent (expected a ${want})`);
      continue;
    }
    const p = byId.get(i.parent_id);
    if (!p) add("unresolved_parent", [i.id, i.parent_id], `Parent ${i.parent_id} of ${i.id} does not exist`);
    else if (p.kind !== want) add("invalid_nesting", [i.id, p.id], `${i.kind} ${i.id} cannot sit under ${p.kind} ${p.id}`);
  }
  const parentEdges: [string, string][] = doc.items.filter((i) => i.parent_id && byId.has(i.parent_id)).map((i) => [i.id, i.parent_id!]);
  for (const c of findCycles([...byId.keys()], parentEdges)) add("parent_cycle", c, `Parent chain loops through ${c.join(", ")}`);
  const depEdges: [string, string][] = [];
  for (const d of [...doc.dependencies].sort((a, b) => a.id.localeCompare(b.id))) {
    const a = byId.get(d.from_id);
    const b = byId.get(d.to_id);
    if (!a || !b) {
      add("unresolved_dependency", [d.id, ...[d.from_id, d.to_id].filter((x) => !byId.has(x))], `Dependency ${d.id} references an unknown item`);
      continue;
    }
    if (!DEP_KINDS.includes(a.kind) || !DEP_KINDS.includes(b.kind)) add("invalid_dependency_kind", [d.id], `Dependency ${d.id} must connect tasks, phases or milestones`);
    depEdges.push([d.from_id, d.to_id]);
  }
  for (const c of findCycles([...byId.keys()], depEdges)) add("dependency_cycle", c, `Dependency cycle: ${c.join(", ")}`);
  for (const i of doc.items) for (const g of i.gates) if (!byId.has(g)) add("unresolved_gate", [i.id, g], `Gate ${g} of milestone ${i.id} does not exist`);
  for (const r of records) if (!byId.has(r.item_id)) add("unresolved_progress_item", [r.item_id], `Progress record refers to unknown item ${r.item_id}`);
  return out.sort((a, b) => a.code.localeCompare(b.code) || a.ids.join().localeCompare(b.ids.join()));
}

export type TaskState = "verified" | "unverified_no_evidence" | "unverified" | "failed" | "cancelled" | "no_record";

/** A plan task is verified only with verification state `verified` AND at least one evidence ref (FR-DB-PRG-002.2). */
export function taskState(rec: ProgressRecord | undefined): TaskState {
  if (!rec) return "no_record";
  if (rec.status === "cancelled") return "cancelled";
  const v = rec.verification?.state;
  if (v === "verified") return rec.evidence_refs.length > 0 ? "verified" : "unverified_no_evidence";
  if (v === "failed") return "failed";
  return "unverified";
}

export const TASK_STATE_LABEL: Record<TaskState, string> = {
  verified: "verified",
  unverified_no_evidence: "unverified (no evidence)",
  unverified: "unverified",
  failed: "verification failed",
  cancelled: "cancelled",
  no_record: "no progress record",
};

export interface ItemProgress {
  itemId: string;
  kind: ItemKind;
  /** Declared by a source, never computed. null = "unknown". */
  estimatedPercent: number | null;
  /** Verified leaf plan tasks over non-cancelled leaf plan tasks (count-based, OD-DB-11). */
  verified: number;
  total: number;
  /** A parent with no leaves shows "no work items". */
  noWorkItems: boolean;
  taskState?: TaskState;
}

export function childrenOf(doc: PlanDocument): Map<string, PlanItem[]> {
  const m = new Map<string, PlanItem[]>();
  const ids = new Set(doc.items.map((i) => i.id));
  for (const i of doc.items) {
    if (i.parent_id && ids.has(i.parent_id)) {
      const l = m.get(i.parent_id) ?? [];
      l.push(i);
      m.set(i.parent_id, l);
    }
  }
  for (const l of m.values()) l.sort((a, b) => a.id.localeCompare(b.id));
  return m;
}

/** Pure. Same input gives the same output, independent of input order (FR-DB-PRG-002.5, NFR-DB-003). */
export function computeProgress(doc: PlanDocument, records: ProgressRecord[]): ItemProgress[] {
  const rec = new Map(records.map((r) => [r.item_id, r]));
  const kids = childrenOf(doc);
  const memo = new Map<string, { verified: number; total: number }>();
  const leaves = (id: string, seen: Set<string>): { verified: number; total: number } => {
    const hit = memo.get(id);
    if (hit) return hit;
    const item = doc.items.find((i) => i.id === id)!;
    let res = { verified: 0, total: 0 };
    if (item.kind === "task") {
      const s = taskState(rec.get(id));
      res = s === "cancelled" ? { verified: 0, total: 0 } : { verified: s === "verified" ? 1 : 0, total: 1 };
    } else if (!seen.has(id)) {
      seen.add(id);
      for (const c of kids.get(id) ?? []) {
        const r = leaves(c.id, seen);
        res.verified += r.verified;
        res.total += r.total;
      }
    }
    memo.set(id, res);
    return res;
  };
  const hasTaskLeaf = (id: string, seen = new Set<string>()): boolean => {
    if (seen.has(id)) return false;
    seen.add(id);
    return (kids.get(id) ?? []).some((c) => c.kind === "task" || hasTaskLeaf(c.id, seen));
  };
  return [...doc.items]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((i) => {
      const r = leaves(i.id, new Set());
      return {
        itemId: i.id,
        kind: i.kind,
        estimatedPercent: rec.get(i.id)?.estimated_percent ?? null,
        verified: r.verified,
        total: r.total,
        noWorkItems: i.kind === "task" ? false : !hasTaskLeaf(i.id),
        taskState: i.kind === "task" ? taskState(rec.get(i.id)) : undefined,
      };
    });
}

export interface MilestoneStatus {
  itemId: string;
  target?: number | string;
  gates: { id: string; title: string | null; verified: boolean }[];
  noGates: boolean;
  /** Reached only when gates is non-empty and every gate is verified (FR-DB-PRG-003.2). */
  reached: boolean;
}

export function milestoneStatuses(doc: PlanDocument, records: ProgressRecord[]): MilestoneStatus[] {
  const prog = new Map(computeProgress(doc, records).map((p) => [p.itemId, p]));
  const title = new Map(doc.items.map((i) => [i.id, i.title]));
  const verified = (id: string) => {
    const p = prog.get(id);
    if (!p) return false;
    return p.kind === "task" ? p.taskState === "verified" : p.total > 0 && p.verified === p.total;
  };
  return doc.items
    .filter((i) => i.kind === "milestone")
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((m) => {
      const gates = m.gates.map((g) => ({ id: g, title: title.get(g) ?? null, verified: verified(g) }));
      return { itemId: m.id, target: m.target, gates, noGates: gates.length === 0, reached: gates.length > 0 && gates.every((g) => g.verified) };
    });
}

const REQ_PATTERN = /^(FR|NFR|AS|C)-[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;

export interface ChecklistRow {
  itemId: string;
  title: string;
  requirementRefs: string[];
  untraced: boolean;
  invalidRefs: string[];
  state: TaskState;
  estimatedPercent: number | null;
  estimate: { value: number; unit: string; basis: string } | null;
}

export function checklist(doc: PlanDocument, records: ProgressRecord[]): ChecklistRow[] {
  const rec = new Map(records.map((r) => [r.item_id, r]));
  return doc.items
    .filter((i) => i.kind === "task")
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((i) => ({
      itemId: i.id,
      title: i.title,
      requirementRefs: i.requirement_refs,
      untraced: i.requirement_refs.length === 0,
      invalidRefs: i.requirement_refs.filter((r) => !REQ_PATTERN.test(r)),
      state: taskState(rec.get(i.id)),
      estimatedPercent: rec.get(i.id)?.estimated_percent ?? null,
      estimate: i.estimate ? { value: i.estimate.value, unit: i.estimate.unit, basis: i.estimate.basis } : null,
    }));
}

/** Estimate label: always carries its basis; absent estimate is "no estimate" (FR-DB-PLN-002.2, .3). */
export function estimateLabel(e: { value: number; unit: string; basis: string } | null | undefined): string {
  return e ? `${e.value} ${e.unit} (${e.basis})` : "no estimate";
}