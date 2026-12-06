// FICTIONAL MOCK PLAN. Every item is `fictional: true`. Names deliberately avoid real project names.
// Anchor is a fictional calendar start so that actual bars, variance and the "today" line can be exercised.
const P = { provenance: "mock" } as const;
const day = (n: number) => new Date(Date.UTC(2026, 0, 5 + n)).toISOString().slice(0, 10);
const sch = (a: number, b: number) => ({ start: day(a), end: day(b) });
const est = (value: number, unit: string, basis: string, confidence = "medium") => ({ value, unit, basis, confidence, proposed_by: "mock", source_note: "fictional" });
const item = (id: string, kind: string, title: string, parent_id: string | undefined, rest: Record<string, unknown> = {}) =>
  ({ id, kind, title, parent_id, requirement_refs: [], gates: [], fictional: true, ...rest });
const exec = (id: string) => [{ entity_type: "execution", entity_id: id }];

export const plan = {
  id: "plan-sample", title: "Sample Operation A (fictional plan)", ...P,
  anchor: { kind: "calendar", start_date: day(0) },
  items: [
    item("op-sample-a", "operation", "Sample Operation A", undefined),
    item("ph-sample-1", "phase", "Sample Phase One", "op-sample-a", { schedule: sch(0, 6) }),
    item("ph-sample-2", "phase", "Sample Phase Two", "op-sample-a"),
    item("ph-sample-3", "phase", "Sample Phase Three", "op-sample-a", { schedule: sch(10, 12) }),
    item("pt-s1", "task", "Sample task one", "ph-sample-1", { requirement_refs: ["FR-SAMPLE-001"], estimate: est(2, "working_day", "proposed", "high"), schedule: sch(0, 2) }),
    item("pt-s2", "task", "Sample task two", "ph-sample-1", { requirement_refs: ["FR-SAMPLE-002", "NFR-SAMPLE-001"], estimate: est(2, "working_day", "approved"), schedule: sch(2, 4) }),
    item("pt-s3", "task", "Sample task three (overlaps, untraced)", "ph-sample-1", { estimate: est(1.5, "working_day", "proposed", "low"), schedule: sch(1, 3) }),
    item("pt-s4", "task", "Sample task four (unscheduled, bad reference)", "ph-sample-1", { requirement_refs: ["BAD-REF"] }),
    item("ms-sample-1", "milestone", "Sample milestone reached", "ph-sample-1", { target: day(2), gates: ["pt-s1"] }),
    item("ms-sample-2", "milestone", "Sample milestone with no gates", "ph-sample-1", { target: day(6) }),
    item("pt-s5", "task", "Sample task five (finished, late)", "ph-sample-2", { requirement_refs: ["FR-SAMPLE-003"], estimate: est(3, "calendar_day", "proposed"), schedule: sch(4, 7) }),
    item("pt-s6", "task", "Sample task six (in progress)", "ph-sample-2", { requirement_refs: ["FR-SAMPLE-003"], estimate: est(2, "calendar_day", "proposed"), schedule: sch(7, 9) }),
    item("pt-s7", "task", "Sample task seven (cancelled)", "ph-sample-2", { requirement_refs: ["FR-SAMPLE-004"], estimate: est(1, "working_day", "proposed"), schedule: sch(5, 6) }),
    item("pt-s8", "task", "Sample task eight (end before start)", "ph-sample-2", { requirement_refs: ["NFR-SAMPLE-002"], schedule: { start: day(9), end: day(8) } }),
    item("ms-sample-3", "milestone", "Sample milestone not reached", "ph-sample-2", { target: day(9), gates: ["pt-s5", "pt-s6"] }),
    item("pt-s9", "task", "Sample task nine (outside parent, in cycle)", "ph-sample-3", { requirement_refs: ["FR-SAMPLE-005"], schedule: sch(11, 14) }),
    item("pt-s10", "task", "Sample task ten (in cycle)", "ph-sample-3", { requirement_refs: ["FR-SAMPLE-005"], schedule: sch(12, 13) }),
  ],
  dependencies: [
    { id: "dep-1", from_id: "pt-s1", to_id: "pt-s2", type: "finish_to_start" },
    { id: "dep-2", from_id: "pt-s2", to_id: "pt-s3", type: "finish_to_start" }, // s3 starts before s2 ends: warning
    { id: "dep-3", from_id: "pt-s5", to_id: "pt-s6", type: "finish_to_start" },
    { id: "dep-4", from_id: "pt-s9", to_id: "pt-s10", type: "finish_to_start" },
    { id: "dep-5", from_id: "pt-s10", to_id: "pt-s9", type: "finish_to_start" }, // cycle with dep-4
  ],
};

const rec = (item_id: string, status: string, rest: Record<string, unknown> = {}) => ({ item_id, status, evidence_refs: [], ...rest, ...P });

export const progress = [
  rec("pt-s1", "done", { estimated_percent: 100, verification: { state: "verified", verified_at: "2026-01-07T09:00:00Z" }, evidence_refs: exec("ex-sample-pt1") }),
  rec("pt-s2", "in_progress", { estimated_percent: 50, verification: { state: "unverified" } }),
  rec("pt-s3", "done", { verification: { state: "verified" } }), // declared verified, no evidence
  rec("pt-s4", "not_started"),
  rec("pt-s5", "done", { estimated_percent: 100, verification: { state: "verified" }, evidence_refs: exec("ex-sample-pt5") }),
  rec("pt-s6", "in_progress", { estimated_percent: 30, verification: { state: "unverified" }, evidence_refs: exec("ex-sample-pt6") }),
  rec("pt-s7", "cancelled"),
  rec("pt-s8", "in_progress", { verification: { state: "failed" }, evidence_refs: exec("ex-sample-pt8") }),
  rec("pt-s9", "not_started"),
  rec("pt-s10", "not_started"),
];
