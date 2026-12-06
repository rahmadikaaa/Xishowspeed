import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createMockAdapter } from "@/data/mock-adapter";
import { runReadPortContract } from "./helpers/readPortContract";

runReadPortContract("mock adapter", createMockAdapter, {
  taskId: "task-sample-1",
  workflowId: "wf-sample-v2",
  executionId: "ex-st-a-1",
  missingTaskId: "no-such-task",
});

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

describe("FR-DB-MOK-001 mock data is labelled, fictional and isolated", () => {
  it("every mock record has provenance mock; plan items are fictional", async () => {
    const p = createMockAdapter();
    const all = [
      ...(await p.listAgents()), ...(await p.listSkills()), ...(await p.listTools()),
      ...(await p.listTasks!()), ...(await p.listWorkflows!()),
      ...(await p.getTaskExecutions("task-sample-1")),
      ...(await p.getProgressRecords!()), ...(await p.listCreativeGraphs!()),
    ];
    expect(all.every((r) => r.provenance === "mock")).toBe(true);
    const plan = (await p.getPlanDocument!())!;
    expect(plan.provenance).toBe("mock");
    expect(plan.items.every((i) => i.fictional === true)).toBe(true);
  });
  it("nothing outside the mock adapter imports the fixtures", () => {
    const root = join(__dirname, "../src");
    const offenders = walk(root)
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => !f.replace(/\\/g, "/").includes("/data/mock-adapter/") && !f.replace(/\\/g, "/").includes("/data/mock-fixtures/"))
      .filter((f) => /mock-fixtures/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
  it("no fixture name matches a real operation, phase or task name of this project", () => {
    const text = walk(join(__dirname, "../src/data/mock-fixtures")).map((f) => readFileSync(f, "utf8")).join("\n");
    expect(text).not.toMatch(/\bT-\d\d\b|Foundation and contracts|Agent Harness|Execution Dependency Graph|Creative Flow Graph|Phase 0 gate/i);
  });
  it("includes a creative flow plus a second non-creative document, and each estimate basis", async () => {
    const p = createMockAdapter();
    const g = await p.listCreativeGraphs!();
    expect(g.map((d) => d.kind).sort()).toEqual(["creative-flow", "supply-chain"]);
    const plan = (await p.getPlanDocument!())!;
    const bases = new Set(plan.items.map((i) => i.estimate?.basis));
    expect(bases.has("proposed") && bases.has("approved")).toBe(true);
  });
});
