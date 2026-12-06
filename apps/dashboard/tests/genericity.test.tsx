import { fireEvent, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { renderWith } from "./helpers/render";
import { createMockAdapter } from "@/data/mock-adapter";
import { creativeFlow, supplyChain } from "@/data/mock-fixtures/graphs";
import { CreativeFlowView } from "@/features/creative-flow/CreativeFlowView";

const SRC = resolve(import.meta.dirname, "../src");
const node = (id: string) => document.querySelector(`[data-node="${id}"]`)!;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}
const rel = (p: string) => relative(SRC, p).split(sep).join("/");
const importsOf = (file: string): string[] =>
  [...readFileSync(file, "utf8").matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]);
/** Resolve a specifier to a path relative to src, or null for npm packages. */
function target(file: string, spec: string): string | null {
  if (spec.startsWith("@/")) return spec.slice(2);
  if (spec.startsWith(".")) return rel(resolve(dirname(file), spec));
  return null;
}

describe("FR-DB-CRG-001.5 a second non-creative document renders with no source change", () => {
  it("renders, is selectable in the existing view, and its inspector shows data-driven fields", async () => {
    expect(supplyChain.kind).not.toBe(creativeFlow.kind);
    const types = new Set(supplyChain.nodes.map((n) => n.node_type));
    expect([...types].some((t) => creativeFlow.nodes.some((n) => n.node_type === t))).toBe(false);

    renderWith(<CreativeFlowView />, createMockAdapter());
    await screen.findByTestId("graph-canvas");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: supplyChain.id } });

    expect(screen.getByText(/Kind: supply-chain/)).toBeInTheDocument();
    expect(screen.queryByTestId("graph-invalid")).toBeNull();
    for (const n of supplyChain.nodes) expect(node(n.id)).not.toBeNull();
    expect(document.querySelector('[data-edge="wh-1>store-1"]')).not.toBeNull();
    expect(document.querySelector('[data-node="idea-1"]')).toBeNull();

    fireEvent.click(node("wh-1"));
    const inspector = await screen.findByTestId("flow-inspector");
    expect(inspector).toHaveTextContent("warehouse");
    expect(inspector).toHaveTextContent("400");
    expect(within(inspector).getByRole("button", { name: "Supplier one" })).toBeInTheDocument();
    expect(within(inspector).getByRole("button", { name: "Store south" })).toBeInTheDocument();
    expect(inspector).toHaveTextContent("ships_to");
  });
});

describe("FR-DB-CRG-001.1 / FR-DB-EXG-001.1 static checks", () => {
  it("no fixture node or edge id literal appears in non-fixture source", () => {
    const ids = new Set<string>();
    for (const d of [creativeFlow, supplyChain]) {
      d.nodes.forEach((n) => ids.add(n.id));
      d.edges.forEach((e) => ids.add(e.id));
    }
    const hits: string[] = [];
    for (const f of files(SRC)) {
      if (rel(f).startsWith("data/mock-fixtures/")) continue;
      const text = readFileSync(f, "utf8");
      for (const m of text.matchAll(/(["'`])((?:(?!\1)[^\\\n])*)\1/g)) {
        if (ids.has(m[2])) hits.push(`${rel(f)}: ${m[0]}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("execution-graph and creative-flow do not import each other", () => {
    const bad: string[] = [];
    for (const [self, other] of [["execution-graph", "creative-flow"], ["creative-flow", "execution-graph"]]) {
      for (const f of files(join(SRC, "features", self))) {
        for (const s of importsOf(f)) {
          const t = target(f, s);
          if (t && (t === `features/${other}` || t.startsWith(`features/${other}/`))) bad.push(`${rel(f)} -> ${s}`);
        }
      }
    }
    expect(files(join(SRC, "features", "creative-flow")).length).toBeGreaterThan(0);
    expect(files(join(SRC, "features", "execution-graph")).length).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });

  it("neither feature imports a Core module (anything outside src, or an agent-harness / core package)", () => {
    const bad: string[] = [];
    for (const feature of ["execution-graph", "creative-flow"]) {
      for (const f of files(join(SRC, "features", feature))) {
        for (const s of importsOf(f)) {
          const t = target(f, s);
          const outside = t !== null && (t.startsWith("..") || /^(src|apps|packages|core)(\/|$)/.test(t));
          const corePkg = /agent[-_]?harness|(^|[/@])core([/.]|$)/i.test(s);
          if (outside || corePkg) bad.push(`${rel(f)} -> ${s}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
