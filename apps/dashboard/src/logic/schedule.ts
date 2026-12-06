import type { EstimateBasis, Estimate, PlanDocument, PlanItem, ProgressRecord, TimeValue } from "@/model/plan";
import { findCycles } from "@/util/cycles";
import { childrenOf } from "./plan";

// Pure schedule logic (FR-DB-TLN-002, TLN-003). Nothing is auto-corrected and no value is invented.
// Axis values: day offsets for a relative anchor, UTC days since epoch for a calendar anchor.

const DAY = 86_400_000;
/** The unit of actual durations. Estimates in any other unit are not compared with actuals (FR-DB-TLN-002.5). */
export const ACTUAL_UNIT = "calendar_day";

export interface Actual { start?: string; end?: string }
export interface Bar { start: number; end: number }
export type WarningType = "end_before_start" | "child_outside_parent" | "successor_before_predecessor" | "dependency_cycle";
export interface ScheduleWarning { type: WarningType; ids: string[]; message: string }

export interface ScheduleRow {
  item: PlanItem;
  depth: number;
  /** Declared schedule. */
  planned?: Bar;
  /** max(end) - min(start) over dated children, only for containers without a declared estimate. */
  rolledUp?: Bar & { partial: boolean };
  /** Basis shown on the planned bar: the estimate basis, "rolled_up", or null = "no estimate". */
  basis: EstimateBasis | null;
  estimate?: Estimate;
  milestone?: number;
  actual?: { start: number; end?: number };
  actualIso?: Actual;
  inProgress: boolean;
  elapsedDays?: number;
  actualDays?: number;
  varianceDays?: number;
  lane: number;
  unitMismatch: boolean;
  mixedUnits?: string[];
  warnings: ScheduleWarning[];
}

export interface Schedule {
  anchor: PlanDocument["anchor"];
  rows: ScheduleRow[];
  unscheduled: PlanItem[];
  warnings: ScheduleWarning[];
  domain?: { min: number; max: number };
  today?: number;
}

export function toAxis(v: TimeValue, anchor: PlanDocument["anchor"]): number {
  return anchor.kind === "relative" ? Number(v) : Date.parse(String(v)) / DAY;
}
export function formatAxis(v: number, anchor: PlanDocument["anchor"]): string {
  return anchor.kind === "relative" ? `Day ${+v.toFixed(2)}` : new Date(v * DAY).toISOString().slice(0, 10);
}

export interface ScheduleOptions {
  records?: ProgressRecord[];
  /** Actuals read from linked Core executions. They take precedence over a progress record. */
  executionActuals?: Map<string, Actual>;
  now?: Date;
}

export function buildSchedule(doc: PlanDocument, opts: ScheduleOptions = {}): Schedule {
  const { anchor } = doc;
  const kids = childrenOf(doc);
  const byId = new Map(doc.items.map((i) => [i.id, i]));
  const rec = new Map((opts.records ?? []).map((r) => [r.item_id, r]));
  const now = opts.now?.getTime();

  const declared = (i: PlanItem): Bar | undefined =>
    i.schedule ? { start: toAxis(i.schedule.start, anchor), end: toAxis(i.schedule.end, anchor) } : undefined;

  const rolled = new Map<string, Bar & { partial: boolean }>();
  const units = new Map<string, string[]>();
  const span = (id: string, seen = new Set<string>()): Bar | undefined => {
    if (seen.has(id)) return undefined;
    seen.add(id);
    const i = byId.get(id)!;
    return declared(i) ?? rolled.get(id) ?? computeRolled(i, seen);
  };
  const computeRolled = (i: PlanItem, seen: Set<string>): (Bar & { partial: boolean }) | undefined => {
    if (i.kind === "task" || i.kind === "milestone") return undefined;
    const cs = (kids.get(i.id) ?? []).filter((c) => c.kind !== "milestone");
    const bars = cs.map((c) => span(c.id, seen));
    const dated = bars.filter((b): b is Bar => !!b);
    const us = [...new Set(cs.map((c) => c.estimate?.unit).filter((x): x is string => !!x))].sort();
    if (us.length > 1) units.set(i.id, us);
    if (!dated.length) return undefined;
    const r = {
      start: Math.min(...dated.map((b) => b.start)),
      end: Math.max(...dated.map((b) => b.end)),
      partial: dated.length < cs.length,
    };
    rolled.set(i.id, r);
    return r;
  };
  for (const i of doc.items) if (!i.estimate) computeRolled(i, new Set());

  // Row order: depth first. Siblings by planned start (or milestone target), then id.
  const sortKey = (i: PlanItem) => declared(i)?.start ?? rolled.get(i.id)?.start ?? (i.target !== undefined ? toAxis(i.target, anchor) : Infinity);
  const order: { item: PlanItem; depth: number }[] = [];
  const visit = (i: PlanItem, depth: number, seen: Set<string>) => {
    if (seen.has(i.id)) return;
    seen.add(i.id);
    order.push({ item: i, depth });
    [...(kids.get(i.id) ?? [])].sort((a, b) => sortKey(a) - sortKey(b) || a.id.localeCompare(b.id)).forEach((c) => visit(c, depth + 1, seen));
  };
  const ids = new Set(doc.items.map((i) => i.id));
  const seen = new Set<string>();
  doc.items
    .filter((i) => !i.parent_id || !ids.has(i.parent_id))
    .sort((a, b) => a.id.localeCompare(b.id))
    .forEach((r) => visit(r, 0, seen));
  // Items only reachable through a parent cycle still get a row.
  doc.items.filter((i) => !seen.has(i.id)).sort((a, b) => a.id.localeCompare(b.id)).forEach((i) => visit(i, 0, seen));

  const rows: ScheduleRow[] = order.map(({ item, depth }) => {
    const planned = declared(item);
    const ru = rolled.get(item.id);
    const r = rec.get(item.id);
    const act: Actual | undefined = opts.executionActuals?.get(item.id) ?? (r && r.evidence_refs.length > 0 ? r.actual : undefined);
    const actualIso = act && (act.start || act.end) ? { start: act.start, end: act.end } : undefined;
    const s = actualIso?.start ? Date.parse(actualIso.start) : undefined;
    const e = actualIso?.end ? Date.parse(actualIso.end) : undefined;
    const finished = s !== undefined && e !== undefined;
    const inProgress = s !== undefined && e === undefined;
    const actualDays = finished ? (e - s) / DAY : undefined;
    const estimate = item.estimate;
    let varianceDays: number | undefined;
    let unitMismatch = !!units.get(item.id);
    if (finished && estimate) {
      if (estimate.unit === ACTUAL_UNIT) varianceDays = actualDays! - estimate.value;
      else unitMismatch = true;
    }
    return {
      item, depth, planned,
      rolledUp: !planned ? ru : undefined,
      basis: item.estimate ? item.estimate.basis : !planned && ru ? "rolled_up" : null,
      estimate,
      milestone: item.kind === "milestone" && item.target !== undefined ? toAxis(item.target, anchor) : undefined,
      // Actual bars exist only on a calendar axis. A relative anchor is never converted to dates.
      actual: anchor.kind === "calendar" && s !== undefined ? { start: s / DAY, end: e !== undefined ? e / DAY : undefined } : undefined,
      actualIso,
      inProgress,
      elapsedDays: inProgress && now !== undefined ? Math.max(0, (now - s!) / DAY) : undefined,
      actualDays, varianceDays,
      lane: 0, unitMismatch, mixedUnits: units.get(item.id), warnings: [],
    };
  });

  // Lanes: interval-greedy per parent, ordered by start then id. Touching bars do not overlap.
  const groups = new Map<string, ScheduleRow[]>();
  for (const row of rows) {
    const bar = row.planned ?? row.rolledUp;
    if (!bar || bar.end < bar.start) continue;
    const k = row.item.parent_id ?? "";
    groups.set(k, [...(groups.get(k) ?? []), row]);
  }
  for (const g of groups.values()) {
    const ends: number[] = [];
    g.sort((a, b) => (a.planned ?? a.rolledUp)!.start - (b.planned ?? b.rolledUp)!.start || a.item.id.localeCompare(b.item.id));
    for (const row of g) {
      const bar = (row.planned ?? row.rolledUp)!;
      let lane = ends.findIndex((end) => end <= bar.start);
      if (lane < 0) lane = ends.length;
      ends[lane] = bar.end;
      row.lane = lane;
    }
  }

  // Warnings (never correct the data).
  const warnings: ScheduleWarning[] = [];
  const warn = (type: WarningType, wids: string[], message: string) => {
    const w = { type, ids: wids, message };
    warnings.push(w);
    for (const row of rows) if (wids.includes(row.item.id)) row.warnings.push(w);
  };
  for (const row of [...rows].sort((a, b) => a.item.id.localeCompare(b.item.id))) {
    if (row.planned && row.planned.end < row.planned.start) warn("end_before_start", [row.item.id], `${row.item.id} ends before it starts`);
    const p = row.item.parent_id ? byId.get(row.item.parent_id) : undefined;
    const pb = p && declared(p);
    if (row.planned && pb && (row.planned.start < pb.start || row.planned.end > pb.end))
      warn("child_outside_parent", [row.item.id, p!.id], `${row.item.id} lies outside its parent ${p!.id}`);
  }
  const depEdges: [string, string][] = [];
  for (const d of [...doc.dependencies].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!byId.has(d.from_id) || !byId.has(d.to_id)) continue;
    depEdges.push([d.from_id, d.to_id]);
    const a = span(d.from_id);
    const b = span(d.to_id);
    if (a && b && b.start < a.end) warn("successor_before_predecessor", [d.from_id, d.to_id], `${d.to_id} starts before ${d.from_id} ends`);
  }
  for (const c of findCycles([...byId.keys()], depEdges)) warn("dependency_cycle", c, `Dependency cycle: ${c.join(", ")}`);

  const bars: number[] = [];
  for (const r of rows) {
    const b = r.planned ?? r.rolledUp;
    if (b) bars.push(b.start, b.end);
    if (r.milestone !== undefined) bars.push(r.milestone);
    if (r.actual) bars.push(r.actual.start, ...(r.actual.end !== undefined ? [r.actual.end] : []));
  }
  const unscheduled = rows
    .filter((r) => !r.planned && !r.rolledUp && r.milestone === undefined)
    .map((r) => r.item)
    .sort((a, b) => a.id.localeCompare(b.id));

  return {
    anchor, rows, unscheduled, warnings,
    domain: bars.length ? { min: Math.min(...bars), max: Math.max(...bars) } : undefined,
    today: anchor.kind === "calendar" && now !== undefined ? now / DAY : undefined,
  };
}

/** Actuals from linked Core executions (FR-DB-TLN-002.4). Planned values never reach this function. */
export function actualsFromExecutions(
  evidence: Map<string, { started_at?: string; completed_at?: string; status?: string }[]>,
): Map<string, Actual> {
  const out = new Map<string, Actual>();
  for (const [itemId, execs] of evidence) {
    const started = execs.map((e) => e.started_at).filter((x): x is string => !!x).sort();
    if (!started.length) continue;
    const allDone = execs.length > 0 && execs.every((e) => !!e.completed_at);
    const ended = execs.map((e) => e.completed_at).filter((x): x is string => !!x).sort();
    out.set(itemId, { start: started[0], end: allDone ? ended[ended.length - 1] : undefined });
  }
  return out;
}