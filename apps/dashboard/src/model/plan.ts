import { PROVENANCES, readRef, type Provenance, type Ref } from "./common";
import { isIsoDate, parseWith, Reader } from "./validate";

// Planning read model (design §4.3). Dashboard-side only. Imports nothing from the Core.
// PlanItem holds plan/proposal fields. ProgressRecord holds observed fields. They are separate types (FR-DB-PLN-002).

export const ITEM_KINDS = ["operation", "phase", "milestone", "task"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const ESTIMATE_BASES = ["proposed", "approved", "rolled_up"] as const;
export type EstimateBasis = (typeof ESTIMATE_BASES)[number];
export const CONFIDENCES = ["low", "medium", "high"] as const;

export interface Estimate {
  value: number;
  unit: string;
  basis: EstimateBasis;
  confidence?: (typeof CONFIDENCES)[number];
  proposed_by?: string;
  source_note?: string;
}
/** Day offset (relative anchor) or ISO date (calendar anchor). */
export type TimeValue = number | string;
export interface PlanItem {
  id: string;
  kind: ItemKind;
  title: string;
  parent_id?: string;
  requirement_refs: string[];
  estimate?: Estimate;
  schedule?: { start: TimeValue; end: TimeValue };
  target?: TimeValue;
  gates: string[];
  fictional?: boolean;
}
export interface PlanDependency {
  id: string;
  from_id: string;
  to_id: string;
  type: "finish_to_start";
}
export type Anchor = { kind: "relative" } | { kind: "calendar"; start_date: string };
export interface PlanDocument {
  id: string;
  title: string;
  provenance: Provenance;
  anchor: Anchor;
  items: PlanItem[];
  dependencies: PlanDependency[];
}

export const PROGRESS_STATUSES = ["not_started", "in_progress", "done", "cancelled"] as const;
export const VERIFICATION_STATES = ["unverified", "verified", "failed"] as const;
export interface ProgressRecord {
  item_id: string;
  status: (typeof PROGRESS_STATUSES)[number];
  estimated_percent?: number;
  verification?: { state: (typeof VERIFICATION_STATES)[number]; verified_at?: string };
  evidence_refs: Ref[];
  actual?: { start?: string; end?: string };
  provenance: Provenance;
}

function readTime(r: Reader, f: string, anchor: Anchor, required: boolean): TimeValue | undefined {
  if (!r.has(f)) {
    if (required) r.issues.push(`${r.path}.${f}: required`);
    return undefined;
  }
  const v = r.get(f);
  if (anchor.kind === "relative") {
    if (typeof v !== "number" || !Number.isFinite(v)) {
      r.issues.push(`${r.path}.${f}: relative anchor needs a day offset number`);
      return undefined;
    }
    return v;
  }
  if (typeof v !== "string" || !isIsoDate(v)) {
    r.issues.push(`${r.path}.${f}: calendar anchor needs an ISO 8601 date`);
    return undefined;
  }
  return v;
}

const readEstimate = (r: Reader): Estimate => ({
  value: r.num("value"),
  unit: r.str("unit"),
  basis: r.oneOf("basis", ESTIMATE_BASES), // required: no default basis
  confidence: r.optOneOf("confidence", CONFIDENCES),
  proposed_by: r.optStr("proposed_by"),
  source_note: r.optStr("source_note"),
});

function readItem(r: Reader, anchor: Anchor): PlanItem {
  // Progress fields never live on a PlanItem.
  if (r.has("actual")) r.issues.push(`${r.path}.actual: not allowed on a plan item (use a progress record)`);
  const kind = r.oneOf("kind", ITEM_KINDS);
  const requirement_refs = r.strArray("requirement_refs", kind === "task");
  return {
    id: r.str("id"),
    kind,
    title: r.str("title"),
    parent_id: r.optStr("parent_id"),
    requirement_refs,
    estimate: r.obj("estimate", readEstimate),
    schedule: r.obj("schedule", (s) => {
      const start = readTime(s, "start", anchor, true);
      const end = readTime(s, "end", anchor, true);
      return { start: start ?? 0, end: end ?? 0 };
    }),
    target: readTime(r, "target", anchor, false),
    gates: r.strArray("gates", false),
    fictional: r.optBool("fictional"),
  };
}

export function readPlanDocument(r: Reader): PlanDocument {
  const anchor = r.reqObj<Anchor>("anchor", (a) => {
    const kind = a.oneOf("kind", ["relative", "calendar"] as const);
    if (kind === "calendar") {
      const d = a.str("start_date");
      if (d && !isIsoDate(d)) a.issues.push(`${a.path}.start_date: expected ISO 8601 date`);
      return { kind, start_date: d };
    }
    return { kind };
  });
  return {
    id: r.str("id"),
    title: r.str("title"),
    provenance: r.oneOf("provenance", PROVENANCES),
    anchor,
    items: r.list("items", (i) => readItem(i, anchor)),
    dependencies: r.list("dependencies", (d) => ({
      id: d.str("id"),
      from_id: d.str("from_id"),
      to_id: d.str("to_id"),
      type: d.oneOf("type", ["finish_to_start"] as const),
    })),
  };
}

export function readProgressRecord(r: Reader): ProgressRecord {
  const iso = (rd: Reader, f: string) => {
    const v = rd.optStr(f);
    if (v !== undefined && !isIsoDate(v)) rd.issues.push(`${rd.path}.${f}: expected ISO 8601 timestamp`);
    return v;
  };
  return {
    item_id: r.str("item_id"),
    status: r.oneOf("status", PROGRESS_STATUSES),
    estimated_percent: (() => {
      const p = r.optNum("estimated_percent");
      if (p !== undefined && (p < 0 || p > 100)) r.issues.push(`${r.path}.estimated_percent: must be 0..100`);
      return p;
    })(),
    verification: r.obj("verification", (v) => ({
      state: v.oneOf("state", VERIFICATION_STATES),
      verified_at: v.optStr("verified_at"),
    })),
    evidence_refs: r.list("evidence_refs", readRef),
    actual: r.obj("actual", (a) => ({ start: iso(a, "start"), end: iso(a, "end") })),
    provenance: r.oneOf("provenance", PROVENANCES),
  };
}

export const parsePlanDocument = (raw: unknown) => parseWith(raw, readPlanDocument, "plan document");
export const parseProgressRecord = (raw: unknown) => parseWith(raw, readProgressRecord, "progress record");

/** File format read by the plan source: one plan and its progress records. */
export interface PlanBundle {
  plan: PlanDocument;
  progress: ProgressRecord[];
}
export const parsePlanBundle = (raw: unknown): PlanBundle =>
  parseWith(
    raw,
    (r) => ({
      plan: r.reqObj("plan", readPlanDocument),
      progress: r.list("progress", readProgressRecord, false),
    }),
    "plan file",
  );
