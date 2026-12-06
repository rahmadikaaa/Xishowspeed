// NFR-DB-004.1 Measurement only. No timing assertions (OD-DB-13): the suite stays deterministic.
// Run with output: npx vitest run tests/perf.test.tsx
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { GanttChart } from "@/features/planning/GanttChart";
import { GraphCanvas } from "@/graph-core/GraphCanvas";
import { layoutGraph } from "@/graph-core/graph";
import { buildSchedule } from "@/logic/schedule";
import type { GraphDocument } from "@/model/graph";
import { dep, doc, item, sched, task } from "./helpers/plan-builders";

const RUNS = 7;
const SIZES = [50, 500];
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const ms = (n: number) => n.toFixed(1);

/** Layered DAG: n nodes, ~10 per layer, each node depends on two nodes in the previous layer. */
function fixtureGraph(n: number): GraphDocument {
  const ids = Array.from({ length: n }, (_, i) => `n${i}`);
  const edges: GraphDocument["edges"] = [];
  ids.forEach((id, i) => {
    const layer = Math.floor(i / 10);
    if (layer === 0) return;
    for (const k of [0, 3]) {
      const from = ids[(layer - 1) * 10 + ((i + k) % 10)];
      edges.push({ id: `${from}-${id}`, from, to: id, relation: "feeds" });
    }
  });
  return {
    id: "perf", kind: "k", title: "perf", provenance: "mock", constraints: { acyclic: true },
    nodes: ids.map((id) => ({ id, label: id, node_type: "t", attributes: {} })), edges,
  };
}

function Harness({ g }: { g: GraphDocument }) {
  const [sel, setSel] = useState<string | null>(null);
  return <GraphCanvas doc={g} selectedId={sel} onSelect={setSel} />;
}

function timeIt(fn: () => void): number {
  const t = performance.now();
  fn();
  return performance.now() - t;
}

describe("NFR-DB-004.1 performance measurement (no thresholds)", () => {
  it("reports layout, render, and selection time for graph fixtures", () => {
    const rows: string[] = [];
    for (const n of SIZES) {
      const g = fixtureGraph(n);
      const layout: number[] = [], renderT: number[] = [], select: number[] = [];
      for (let r = 0; r < RUNS + 1; r++) {
        const l = timeIt(() => layoutGraph(g));
        const rt = timeIt(() => { render(<Harness g={g} />); });
        const node = document.querySelector(`[data-node="n${Math.floor(n / 2)}"]`)!;
        const st = timeIt(() => { fireEvent.click(node); });
        cleanup();
        if (r > 0) { layout.push(l); renderT.push(rt); select.push(st); } // run 0 = warm-up
      }
      rows.push(`graph  ${String(n).padStart(3)} nodes  layout ${ms(median(layout))} ms  render ${ms(median(renderT))} ms  select ${ms(median(select))} ms`);
    }
    console.log(`[perf] median of ${RUNS} runs (jsdom)\n${rows.join("\n")}`);
    expect(rows).toHaveLength(SIZES.length);
  }, 120_000);

  it("reports schedule and render time for Gantt fixtures", () => {
    const rows: string[] = [];
    for (const n of SIZES) {
      const items = [item("O", "operation"), ...Array.from({ length: n }, (_, i) => task(`T${i}`, "O", sched(i % 40, (i % 40) + 3)))];
      const deps = Array.from({ length: n - 1 }, (_, i) => dep(`d${i}`, `T${i}`, `T${i + 1}`)).filter((_, i) => i % 2 === 0);
      const d = doc(items, deps);
      const sch: number[] = [], renderT: number[] = [], select: number[] = [];
      for (let r = 0; r < RUNS + 1; r++) {
        let s!: ReturnType<typeof buildSchedule>;
        const b = timeIt(() => { s = buildSchedule(d, { now: new Date("2026-01-08T00:00:00Z") }); });
        const Gantt = () => {
          const [sel, setSel] = useState<string | null>(null);
          return <GanttChart schedule={s} selectedId={sel} onSelect={setSel} deps={d.dependencies} />;
        };
        const rt = timeIt(() => { render(<Gantt />); });
        const row = document.querySelector(`button[aria-label^="T${Math.floor(n / 2)}"], [role="button"][aria-label^="T${Math.floor(n / 2)}"]`);
        const st = row ? timeIt(() => { fireEvent.click(row); }) : NaN;
        cleanup();
        if (r > 0) { sch.push(b); renderT.push(rt); select.push(st); }
      }
      rows.push(`gantt  ${String(n).padStart(3)} tasks  buildSchedule ${ms(median(sch))} ms  render ${ms(median(renderT))} ms  select ${ms(median(select))} ms`);
    }
    console.log(`[perf] median of ${RUNS} runs (jsdom)\n${rows.join("\n")}`);
    expect(rows).toHaveLength(SIZES.length);
  }, 120_000);
});
