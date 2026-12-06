import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/plan/route";
import { createPlanFileClient } from "@/data/plan-source/client";
import { loadPlanFile } from "@/data/plan-source/file";
import { createHttpAdapter } from "@/data/http-adapter";
import { validatePlan } from "@/logic/plan";

const PLAN_FILE = path.resolve(import.meta.dirname, "../plan/m1-plan.json");
const tmp = mkdtempSync(path.join(tmpdir(), "plan-"));
const write = (name: string, body: unknown) => {
  const p = path.join(tmp, name);
  writeFileSync(p, typeof body === "string" ? body : JSON.stringify(body));
  return p;
};
const raw = () => JSON.parse(readFileSync(PLAN_FILE, "utf8"));

afterEach(() => vi.unstubAllEnvs());

describe("FR-DB-PLN-001 plan file source: valid file", () => {
  it("FR-DB-PLN-001.1 loads the first plan file with no data problems", async () => {
    const r = await loadPlanFile(PLAN_FILE);
    if (!r.ok) throw new Error(r.message);
    expect(r.bundle.plan.anchor).toEqual({ kind: "relative" });
    expect(validatePlan(r.bundle.plan, r.bundle.progress)).toEqual([]);
  });

  it("FR-DB-PLN-001.2 the plan file matches the proposed schedule in tasks.md (30 tasks, 52.0 wd, dependencies from Dep)", async () => {
    const r = await loadPlanFile(PLAN_FILE);
    if (!r.ok) throw new Error(r.message);
    const tasks = r.bundle.plan.items.filter((i) => i.kind === "task");
    expect(tasks).toHaveLength(30);
    expect(tasks.reduce((s, t) => s + (t.estimate?.value ?? 0), 0)).toBe(52);
    expect(tasks.every((t) => t.requirement_refs.length > 0)).toBe(true);
    const deps = r.bundle.plan.dependencies;
    expect(deps.every((d) => d.type === "finish_to_start")).toBe(true);
    expect(deps.find((d) => d.from_id === "T-02" && d.to_id === "T-04")).toBeDefined();
    expect(deps.filter((d) => d.to_id === "T-16").map((d) => d.from_id).sort()).toEqual(["T-08", "T-12", "T-14", "T-15"]);
    expect(deps.filter((d) => d.to_id === "T-00")).toEqual([]);
  });

  it("FR-DB-PLN-002.1 every estimate in the loaded file keeps basis proposed (no relabelling)", async () => {
    const r = await loadPlanFile(PLAN_FILE);
    if (!r.ok) throw new Error(r.message);
    const estimates = r.bundle.plan.items.flatMap((i) => (i.estimate ? [i.estimate] : []));
    expect(estimates).toHaveLength(30);
    expect(estimates.every((e) => e.basis === "proposed")).toBe(true);
    expect(r.bundle.progress).toEqual([]); // no actuals in the plan file
  });

  it("FR-DB-PLN-001.3 /api/plan serves the configured file and the client reads it through the runtime adapter", async () => {
    vi.stubEnv("DASHBOARD_PLAN_FILE", PLAN_FILE);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    const fetchFn = (async () => new Response(JSON.stringify(body), { status: 200 })) as typeof fetch;
    const port = createHttpAdapter({ baseUrl: "http://localhost:8000/api/v1", plan: createPlanFileClient(fetchFn) });
    expect(port.capabilities.planData).toBe(true);
    expect((await port.getPlanDocument!())?.id).toBe(raw().plan.id);
  });
});

describe("FR-DB-PLN-001 plan file source: invalid file", () => {
  it("FR-DB-PLN-001.4 lists field-named problems for a bad estimate and an actual on a plan item", async () => {
    const bad = raw();
    delete bad.plan.items.find((i: { id: string }) => i.id === "T-01").estimate.basis;
    bad.plan.items.find((i: { id: string }) => i.id === "T-02").actual = { start: "2026-01-01T00:00:00Z" };
    const r = await loadPlanFile(write("bad.json", bad));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(422);
    expect(r.code).toBe("INVALID_PLAN");
    expect(r.issues?.some((m) => m.includes("basis"))).toBe(true);
    expect(r.issues?.some((m) => m.includes("actual"))).toBe(true);
  });

  it("FR-DB-PLN-001.5 reports malformed JSON as an invalid plan", async () => {
    const r = await loadPlanFile(write("broken.json", "{ not json"));
    expect(r).toMatchObject({ ok: false, status: 422, code: "INVALID_PLAN" });
  });

  it("FR-DB-PLN-001.6 /api/plan returns the error envelope with the issues", async () => {
    vi.stubEnv("DASHBOARD_PLAN_FILE", write("empty.json", {}));
    const res = await GET();
    expect(res.status).toBe(422);
    expect((await res.json()).error.issues.length).toBeGreaterThan(0);
  });
});

describe("FR-DB-MOK-002 / FR-DB-INT-004 plan file source: no file configured", () => {
  it("FR-DB-PLN-001.7 returns NO_PLAN for an unset or missing path", async () => {
    expect(await loadPlanFile(undefined)).toMatchObject({ ok: false, status: 404, code: "NO_PLAN" });
    expect(await loadPlanFile(path.join(tmp, "missing.json"))).toMatchObject({ ok: false, status: 404, code: "NO_PLAN" });
  });

  it("FR-DB-PLN-001.8 the client turns NO_PLAN into 'no plan data' (null document, no progress)", async () => {
    vi.stubEnv("DASHBOARD_PLAN_FILE", "");
    const res = await GET();
    expect(res.status).toBe(404);
    const body = await res.json();
    const fetchFn = (async () => new Response(JSON.stringify(body), { status: 404 })) as typeof fetch;
    const client = createPlanFileClient(fetchFn);
    expect(await client.getPlanDocument()).toBeNull();
    expect(await client.getProgressRecords()).toEqual([]);
  });

  it("FR-DB-INT-004.1 without a plan source the runtime adapter reports planData false and offers no plan methods", () => {
    const port = createHttpAdapter({ baseUrl: "http://localhost:8000/api/v1" });
    expect(port.capabilities.planData).toBe(false);
    expect(port.getPlanDocument).toBeUndefined();
  });
});
