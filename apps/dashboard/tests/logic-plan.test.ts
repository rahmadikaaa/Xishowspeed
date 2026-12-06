import { describe, expect, it } from "vitest";
import { checklist, computeProgress, estimateLabel, milestoneStatuses, validatePlan } from "@/logic/plan";
import { dep, doc, item, rec, shuffled, task, verified } from "./helpers/plan-builders";

const base = () => [item("op", "operation"), item("ph", "phase", "op")];

describe("FR-DB-PRG-002 estimated vs verified (pure rollup)", () => {
  it("FR-DB-PRG-002.2 declared verified without evidence is unverified (no evidence)", () => {
    const d = doc([...base(), task("t1", "ph")]);
    const p = computeProgress(d, [rec("t1", "done", { verification: { state: "verified" } })]);
    expect(p.find((x) => x.itemId === "t1")!.taskState).toBe("unverified_no_evidence");
    expect(p.find((x) => x.itemId === "ph")).toMatchObject({ verified: 0, total: 1 });
  });
  it("FR-DB-PRG-002.3 mixed leaf states are counted per verified leaf over non-cancelled leaves", () => {
    const d = doc([...base(), task("a", "ph"), task("b", "ph"), task("c", "ph"), task("x", "ph")]);
    const p = computeProgress(d, [verified("a"), rec("b", "in_progress"), rec("c", "not_started"), rec("x", "cancelled")]);
    expect(p.find((x) => x.itemId === "ph")).toMatchObject({ verified: 1, total: 3 });
    expect(p.find((x) => x.itemId === "op")).toMatchObject({ verified: 1, total: 3 });
  });
  it("cancelled leaves are excluded from the total", () => {
    const d = doc([...base(), task("a", "ph"), task("x", "ph")]);
    expect(computeProgress(d, [verified("a"), rec("x", "cancelled")]).find((x) => x.itemId === "ph")).toMatchObject({ verified: 1, total: 1 });
  });
  it("FR-DB-PRG-002.3 a parent with no leaves shows no work items", () => {
    const p = computeProgress(doc(base()), []);
    expect(p.find((x) => x.itemId === "ph")).toMatchObject({ total: 0, noWorkItems: true });
  });
  it("FR-DB-PRG-002.1 estimated percent is only the declared value, else null (unknown); never averaged", () => {
    const d = doc([...base(), task("a", "ph"), task("b", "ph")]);
    const p = computeProgress(d, [rec("a", "in_progress", { estimated_percent: 40 })]);
    expect(p.find((x) => x.itemId === "a")!.estimatedPercent).toBe(40);
    expect(p.find((x) => x.itemId === "b")!.estimatedPercent).toBeNull();
    expect(p.find((x) => x.itemId === "ph")!.estimatedPercent).toBeNull();
  });
  it("FR-DB-PRG-002.5 / NFR-DB-003 identical output for shuffled input", () => {
    const items = [...base(), task("a", "ph"), task("b", "ph"), item("m", "milestone", "ph", { gates: ["a"] })];
    const recs = [verified("a"), rec("b")];
    expect(computeProgress(doc(shuffled(items)), shuffled(recs))).toEqual(computeProgress(doc(items), recs));
    expect(milestoneStatuses(doc(shuffled(items)), shuffled(recs))).toEqual(milestoneStatuses(doc(items), recs));
    expect(checklist(doc(shuffled(items)), recs)).toEqual(checklist(doc(items), recs));
    const bad = doc([...items, task("z", "nope")], [dep("d", "a", "zz")]);
    expect(validatePlan(doc(shuffled(bad.items), bad.dependencies))).toEqual(validatePlan(bad));
  });
  it("tolerates a parent loop without hanging", () => {
    const d = doc([item("a", "phase", "b"), item("b", "phase", "a")]);
    expect(() => computeProgress(d, [])).not.toThrow();
  });
});

describe("FR-DB-PRG-003 milestones", () => {
  const items = [...base(), task("a", "ph"), task("b", "ph")];
  it("FR-DB-PRG-003.2 reached only when gates are non-empty and all verified", () => {
    const d = doc([...items, item("m1", "milestone", "ph", { gates: ["a", "b"] })]);
    expect(milestoneStatuses(d, [verified("a")])[0]).toMatchObject({ reached: false });
    expect(milestoneStatuses(d, [verified("a"), verified("b")])[0]).toMatchObject({ reached: true });
  });
  it("FR-DB-PRG-003.2 a milestone with no gates is never reached and says so", () => {
    const d = doc([...items, item("m0", "milestone", "ph")]);
    expect(milestoneStatuses(d, [verified("a")])[0]).toMatchObject({ noGates: true, reached: false });
  });
  it("a phase gate is verified when all its leaves are", () => {
    const d = doc([...items, item("m1", "milestone", "ph", { gates: ["ph"] })]);
    expect(milestoneStatuses(d, [verified("a"), verified("b")])[0].reached).toBe(true);
  });
  it("an unknown gate id counts as not verified", () => {
    const d = doc([...items, item("m1", "milestone", "ph", { gates: ["ghost"] })]);
    expect(milestoneStatuses(d, [])[0]).toMatchObject({ reached: false });
  });
});

describe("FR-DB-PRG-001 checklist flags", () => {
  it("FR-DB-PRG-001.2 flags untraced and invalid references", () => {
    const d = doc([...base(), task("ok", "ph", { requirement_refs: ["FR-DB-NAV-001", "NFR-DB-001", "AS-06", "C-DB-02"] }), task("none", "ph", { requirement_refs: [] }), task("bad", "ph", { requirement_refs: ["FR-DB-NAV-001", "REQ_1", "T-05"] })]);
    const rows = Object.fromEntries(checklist(d, []).map((r) => [r.itemId, r]));
    expect(rows.ok).toMatchObject({ untraced: false, invalidRefs: [] });
    expect(rows.none.untraced).toBe(true);
    expect(rows.bad.invalidRefs).toEqual(["REQ_1", "T-05"]);
  });
  it("FR-DB-PLN-002.3 an absent estimate is labelled no estimate; a present one carries its basis", () => {
    expect(estimateLabel(undefined)).toBe("no estimate");
    expect(estimateLabel({ value: 2, unit: "working_day", basis: "proposed" })).toBe("2 working_day (proposed)");
  });
});

describe("FR-DB-PLN-001.3 plan validation lists data problems", () => {
  const codes = (d: ReturnType<typeof doc>) => validatePlan(d).map((p) => p.code);
  it("reports unresolved parent, invalid nesting and a missing parent", () => {
    expect(codes(doc([...base(), task("t", "ghost")]))).toContain("unresolved_parent");
    expect(codes(doc([...base(), item("t", "task", "op")]))).toContain("invalid_nesting");
    expect(codes(doc([item("op", "operation"), item("ph", "phase")]))).toContain("invalid_nesting");
  });
  it("reports unresolved dependency ids, wrong kinds and cycles with ids", () => {
    const items = [...base(), task("a", "ph"), task("b", "ph")];
    expect(codes(doc(items, [dep("d1", "a", "ghost")]))).toContain("unresolved_dependency");
    expect(codes(doc(items, [dep("d1", "op", "a")]))).toContain("invalid_dependency_kind");
    const cyc = validatePlan(doc(items, [dep("d1", "a", "b"), dep("d2", "b", "a")])).find((p) => p.code === "dependency_cycle")!;
    expect(cyc.ids).toEqual(["a", "b"]);
  });
  it("reports duplicate ids, unknown gates and unknown progress items", () => {
    const d = doc([...base(), task("a", "ph"), task("a", "ph"), item("m", "milestone", "ph", { gates: ["ghost"] })]);
    const c = validatePlan(d, [rec("nope")]).map((p) => p.code);
    expect(c).toEqual(expect.arrayContaining(["duplicate_id", "unresolved_gate", "unresolved_progress_item"]));
  });
  it("a clean plan has no problems", () => {
    expect(validatePlan(doc([...base(), task("a", "ph"), task("b", "ph")], [dep("d", "a", "b")]))).toEqual([]);
  });
});