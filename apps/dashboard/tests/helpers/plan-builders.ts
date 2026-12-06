import type { PlanDocument, PlanItem, ProgressRecord } from "@/model/plan";

// Test input only (not product fixtures).
export const item = (id: string, kind: PlanItem["kind"], parent_id?: string, rest: Partial<PlanItem> = {}): PlanItem =>
  ({ id, kind, title: id, parent_id, requirement_refs: [], gates: [], ...rest });
export const task = (id: string, parent: string, rest: Partial<PlanItem> = {}) =>
  item(id, "task", parent, { requirement_refs: ["FR-X-1"], ...rest });
export const doc = (items: PlanItem[], dependencies: PlanDocument["dependencies"] = [], anchor: PlanDocument["anchor"] = { kind: "relative" }): PlanDocument =>
  ({ id: "d", title: "d", provenance: "mock", anchor, items, dependencies });
export const dep = (id: string, from_id: string, to_id: string) => ({ id, from_id, to_id, type: "finish_to_start" as const });
export const rec = (item_id: string, status: ProgressRecord["status"] = "done", rest: Partial<ProgressRecord> = {}): ProgressRecord =>
  ({ item_id, status, evidence_refs: [], provenance: "mock", ...rest });
export const verified = (item_id: string) =>
  rec(item_id, "done", { verification: { state: "verified" }, evidence_refs: [{ entity_type: "execution", entity_id: "e" }] });
export const sched = (start: number, end: number) => ({ schedule: { start, end } });
export const est = (value: number, unit = "working_day", basis: "proposed" | "approved" | "rolled_up" = "proposed") => ({ estimate: { value, unit, basis } });

export function shuffled<T>(a: T[]): T[] {
  const out = [...a];
  let s = 7;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}