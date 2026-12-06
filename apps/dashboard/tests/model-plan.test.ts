import { describe, expect, it } from "vitest";
import { parsePlanBundle, parsePlanDocument, parseProgressRecord } from "@/model/plan";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const doc = () => ({
  id: "p", title: "P", provenance: "mock", anchor: { kind: "relative" },
  items: [
    { id: "op", kind: "operation", title: "Op" },
    { id: "t1", kind: "task", title: "T", parent_id: "op", requirement_refs: ["FR-X-1"],
      estimate: { value: 2, unit: "working_day", basis: "proposed" }, schedule: { start: 0, end: 2 } },
  ],
  dependencies: [],
});

describe("FR-DB-PLN-001 / FR-DB-PLN-002 planning model validators", () => {
  it("loads a valid document", () => {
    expect(parsePlanDocument(doc()).items).toHaveLength(2);
  });
  it("rejects an estimate without basis", () => {
    const d = doc();
    delete (d.items[1] as { estimate?: { basis?: string } }).estimate!.basis;
    expect(() => parsePlanDocument(d)).toThrowError(/estimate\.basis/);
  });
  it("rejects an unknown kind", () => {
    const d = doc();
    d.items[0].kind = "epic";
    expect(() => parsePlanDocument(d)).toThrowError(/kind/);
  });
  it("rejects an actual field on a PlanItem", () => {
    const d = doc();
    (d.items[1] as Record<string, unknown>).actual = { start: "2026-01-01" };
    expect(() => parsePlanDocument(d)).toThrowError(/actual: not allowed/);
  });
  it("requires requirement_refs on a task", () => {
    const d = doc();
    delete (d.items[1] as Record<string, unknown>).requirement_refs;
    expect(() => parsePlanDocument(d)).toThrowError(/requirement_refs/);
  });
  it("rejects schedule values that do not match the anchor kind", () => {
    const d = doc();
    (d.items[1] as { schedule: unknown }).schedule = { start: "2026-01-01", end: "2026-01-02" };
    expect(() => parsePlanDocument(d)).toThrowError(/relative anchor/);
  });
  it("validates progress records: percent range and ISO actuals", () => {
    const rec = { item_id: "t1", status: "done", evidence_refs: [], provenance: "mock" };
    expect(parseProgressRecord(rec).item_id).toBe("t1");
    expect(() => parseProgressRecord({ ...rec, estimated_percent: 120 })).toThrowError(/estimated_percent/);
    expect(() => parseProgressRecord({ ...rec, actual: { start: "yesterday" } })).toThrowError(/actual\.start/);
  });
  it("accepts a bundle with progress", () => {
    const b = parsePlanBundle({ plan: doc(), progress: [] });
    expect(b.progress).toEqual([]);
  });
  it("imports nothing from the Core (model files have no cross-layer imports)", () => {
    const src = readFileSync(join(__dirname, "../src/model/plan.ts"), "utf8");
    expect(src).not.toMatch(/agent_harness|\/data\/|\/features\//);
  });
});
