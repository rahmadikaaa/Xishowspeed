import { describe, expect, it } from "vitest";
import { actualsFromExecutions, buildSchedule, formatAxis } from "@/logic/schedule";
import { dep, doc, est, item, rec, sched, shuffled, task } from "./helpers/plan-builders";

const top = [item("op", "operation"), item("ph", "phase", "op")];
const row = (s: ReturnType<typeof buildSchedule>, id: string) => s.rows.find((r) => r.item.id === id)!;
const E = (x: string) => ({ evidence_refs: [{ entity_type: "execution", entity_id: "e" }], actual: undefined as undefined, ...{ x } });

describe("FR-DB-TLN-003 schedule warnings (never auto-corrected)", () => {
  it("end before start", () => {
    const s = buildSchedule(doc([...top, task("a", "ph", sched(5, 2))]));
    expect(s.warnings.filter((w) => w.type === "end_before_start").map((w) => w.ids)).toEqual([["a"]]);
    expect(row(s, "a").planned).toEqual({ start: 5, end: 2 }); // data untouched
  });
  it("child outside parent", () => {
    const s = buildSchedule(doc([item("op", "operation"), item("ph", "phase", "op", sched(0, 4)), task("a", "ph", sched(3, 6))]));
    expect(s.warnings.find((w) => w.type === "child_outside_parent")!.ids).toEqual(["a", "ph"]);
  });
  it("successor starts before predecessor ends", () => {
    const s = buildSchedule(doc([...top, task("a", "ph", sched(0, 4)), task("b", "ph", sched(3, 5))], [dep("d", "a", "b")]));
    expect(s.warnings.find((w) => w.type === "successor_before_predecessor")!.ids).toEqual(["a", "b"]);
  });
  it("a successor that starts exactly when the predecessor ends is fine", () => {
    const s = buildSchedule(doc([...top, task("a", "ph", sched(0, 4)), task("b", "ph", sched(4, 5))], [dep("d", "a", "b")]));
    expect(s.warnings).toEqual([]);
  });
  it("dependency cycle lists the ids", () => {
    const s = buildSchedule(doc([...top, task("a", "ph", sched(0, 1)), task("b", "ph", sched(1, 2))], [dep("d1", "a", "b"), dep("d2", "b", "a")]));
    expect(s.warnings.find((w) => w.type === "dependency_cycle")!.ids).toEqual(["a", "b"]);
  });
});

describe("FR-DB-TLN-002 rolled-up span, actuals, variance", () => {
  it("FR-DB-TLN-002.1 rolls up max(end)-min(start) over dated children and marks partial when a child has no dates", () => {
    const s = buildSchedule(doc([...top, task("a", "ph", sched(2, 4)), task("b", "ph", sched(6, 9)), task("c", "ph")]));
    expect(row(s, "ph").rolledUp).toEqual({ start: 2, end: 9, partial: true });
    expect(row(s, "ph").basis).toBe("rolled_up");
    expect(row(s, "op").rolledUp).toMatchObject({ start: 2, end: 9 });
    const full = buildSchedule(doc([...top, task("a", "ph", sched(2, 4)), task("b", "ph", sched(6, 9))]));
    expect(row(full, "ph").rolledUp!.partial).toBe(false);
  });
  it("a declared schedule is kept (basis from its estimate or null), not replaced by the roll-up", () => {
    const s = buildSchedule(doc([item("op", "operation"), item("ph", "phase", "op", { ...sched(0, 10), ...est(8) }), task("a", "ph", sched(2, 4))]));
    expect(row(s, "ph").planned).toEqual({ start: 0, end: 10 });
    expect(row(s, "ph").rolledUp).toBeUndefined();
    expect(row(s, "ph").basis).toBe("proposed");
  });
  it("FR-DB-TLN-002.3 a finished item has variance = actual days - estimated days (same unit)", () => {
    const d = doc([...top, task("a", "ph", { ...sched("2026-01-01" as never, "2026-01-04" as never), ...est(3, "calendar_day") })], [], { kind: "calendar", start_date: "2026-01-01" });
    const r = rec("a", "done", { evidence_refs: E("").evidence_refs, actual: { start: "2026-01-01T00:00:00Z", end: "2026-01-05T00:00:00Z" } });
    const row_ = row(buildSchedule(d, { records: [r] }), "a");
    expect(row_.actualDays).toBe(4);
    expect(row_.varianceDays).toBe(1);
    expect(row_.inProgress).toBe(false);
  });
  it("FR-DB-TLN-002.3 an in-progress item shows elapsed time and no variance", () => {
    const d = doc([...top, task("a", "ph", est(3, "calendar_day"))], [], { kind: "calendar", start_date: "2026-01-01" });
    const r = rec("a", "in_progress", { evidence_refs: E("").evidence_refs, actual: { start: "2026-01-01T00:00:00Z" } });
    const row_ = row(buildSchedule(d, { records: [r], now: new Date("2026-01-03T12:00:00Z") }), "a");
    expect(row_).toMatchObject({ inProgress: true, elapsedDays: 2.5 });
    expect(row_.varianceDays).toBeUndefined();
  });
  it("FR-DB-TLN-002.2 absent actuals produce nothing; an actual without evidence is ignored", () => {
    const d = doc([...top, task("a", "ph"), task("b", "ph")], [], { kind: "calendar", start_date: "2026-01-01" });
    const s = buildSchedule(d, { records: [rec("b", "done", { actual: { start: "2026-01-01T00:00:00Z", end: "2026-01-02T00:00:00Z" } })] });
    expect(row(s, "a").actual).toBeUndefined();
    expect(row(s, "b").actual).toBeUndefined(); // no evidence refs
  });
  it("FR-DB-TLN-002.5 mixed units are flagged and not compared", () => {
    const d = doc([...top, task("a", "ph", est(3, "working_day")), task("b", "ph", est(2, "calendar_day"))], [], { kind: "calendar", start_date: "2026-01-01" });
    const r = rec("a", "done", { evidence_refs: E("").evidence_refs, actual: { start: "2026-01-01T00:00:00Z", end: "2026-01-03T00:00:00Z" } });
    const s = buildSchedule(d, { records: [r] });
    expect(row(s, "a")).toMatchObject({ unitMismatch: true });
    expect(row(s, "a").varianceDays).toBeUndefined();
    expect(row(s, "ph").mixedUnits).toEqual(["calendar_day", "working_day"]);
  });
  it("FR-DB-TLN-002.5 a relative anchor is never converted to dates and draws no actual bar", () => {
    const d = doc([...top, task("a", "ph", sched(0, 2))]);
    const r = rec("a", "done", { evidence_refs: E("").evidence_refs, actual: { start: "2026-01-01T00:00:00Z", end: "2026-01-02T00:00:00Z" } });
    const s = buildSchedule(d, { records: [r], now: new Date("2026-01-03T00:00:00Z") });
    expect(row(s, "a").actual).toBeUndefined();
    expect(row(s, "a").actualIso).toBeDefined();
    expect(s.today).toBeUndefined();
    expect(formatAxis(3, d.anchor)).toBe("Day 3");
  });
  it("calendar anchors format as ISO dates and expose today", () => {
    const d = doc([...top, task("a", "ph", sched("2026-01-02" as never, "2026-01-05" as never))], [], { kind: "calendar", start_date: "2026-01-01" });
    const s = buildSchedule(d, { now: new Date("2026-01-03T00:00:00Z") });
    expect(formatAxis(s.domain!.min, d.anchor)).toBe("2026-01-02");
    expect(s.today).toBeCloseTo(Date.parse("2026-01-03T00:00:00Z") / 86_400_000);
  });
});

describe("FR-DB-TLN-001 unscheduled and lanes (NFR-DB-003 deterministic)", () => {
  it("FR-DB-TLN-001.1 items without both schedule values are unscheduled; milestones with a target are not", () => {
    const s = buildSchedule(doc([...top, task("a", "ph"), task("b", "ph", sched(0, 1)), item("m", "milestone", "ph", { target: 1 }), item("m2", "milestone", "ph")]));
    expect(s.unscheduled.map((i) => i.id)).toEqual(["a", "m2"]);
  });
  it("FR-DB-TLN-001.3 overlapping items sit in distinct lanes; touching items share one", () => {
    const s = buildSchedule(doc([...top, task("a", "ph", sched(0, 4)), task("b", "ph", sched(2, 6)), task("c", "ph", sched(4, 8))]));
    expect([row(s, "a").lane, row(s, "b").lane, row(s, "c").lane]).toEqual([0, 1, 0]);
  });
  it("identical output for shuffled input", () => {
    const items = [...top, task("a", "ph", sched(0, 4)), task("b", "ph", sched(2, 6)), task("c", "ph", sched(4, 8)), item("m", "milestone", "ph", { target: 3 })];
    const a = buildSchedule(doc(items));
    const b = buildSchedule(doc(shuffled(items)));
    expect(b.rows.map((r) => [r.item.id, r.lane, r.depth])).toEqual(a.rows.map((r) => [r.item.id, r.lane, r.depth]));
    expect(b.warnings).toEqual(a.warnings);
  });
  it("tolerates a parent loop", () => {
    expect(() => buildSchedule(doc([item("a", "phase", "b"), item("b", "phase", "a")]))).not.toThrow();
  });
});

describe("FR-DB-TLN-002.4 actuals from linked Core executions", () => {
  it("completed, running and time-less executions", () => {
    const m = actualsFromExecutions(new Map([
      ["done", [{ started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-02T00:00:00Z" }]],
      ["running", [{ started_at: "2026-01-01T00:00:00Z" }]],
      ["retry", [{ started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-02T00:00:00Z" }, { started_at: "2026-01-03T00:00:00Z" }]],
      ["none", [{}]],
    ]));
    expect(m.get("done")).toEqual({ start: "2026-01-01T00:00:00Z", end: "2026-01-02T00:00:00Z" });
    expect(m.get("running")).toEqual({ start: "2026-01-01T00:00:00Z", end: undefined });
    expect(m.get("retry")!.end).toBeUndefined();
    expect(m.has("none")).toBe(false);
  });
  it("execution actuals override a progress record and never copy planned values", () => {
    const d = doc([...top, task("a", "ph", sched(0, 2))]);
    const r = rec("a", "done", { evidence_refs: [{ entity_type: "execution", entity_id: "e" }], actual: { start: "2026-02-01T00:00:00Z", end: "2026-02-02T00:00:00Z" } });
    const s = buildSchedule(d, { records: [r], executionActuals: new Map([["a", { start: "2026-03-01T00:00:00Z", end: "2026-03-03T00:00:00Z" }]]) });
    expect(row(s, "a").actualIso).toEqual({ start: "2026-03-01T00:00:00Z", end: "2026-03-03T00:00:00Z" });
    expect(row(s, "a").actualDays).toBe(2);
  });
});