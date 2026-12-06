// T-25: static boundary checks (NFR-DB-001, FR-DB-INT-001, FR-DB-ACT-001).
// Fixture-import isolation (FR-DB-MOK-001) lives in mock-adapter.test.ts; the seam test is shell.test.tsx.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dashboard = join(__dirname, "..");
const src = join(dashboard, "src");
const repoRoot = join(dashboard, "../..");
const norm = (f: string) => f.replace(/\\/g, "/");
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const sources = walk(src).filter((f) => /\.(ts|tsx|mjs|js)$/.test(f));

describe("NFR-DB-001 Dashboard is independent of the Core", () => {
  it("has source files to check", () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it("imports no Core module, Python file, or database driver", () => {
    const spec = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["']([^"']+)["']/g;
    const bad = /agent_harness|\.py$|sqlite|sqlalchemy|better-sqlite3|^pg$|mysql|prisma|drizzle|\.\.\/\.\.\/\.\.\//i;
    const offenders = sources.flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(spec)].filter((m) => bad.test(m[1])).map((m) => `${norm(f)}: ${m[1]}`),
    );
    expect(offenders).toEqual([]);
  });

  it("puts no Dashboard code under src/agent_harness/ at the repo root", () => {
    expect(existsSync(join(repoRoot, "src", "agent_harness"))).toBe(false);
    expect(existsSync(join(src, "agent_harness"))).toBe(false);
  });
});

describe("FR-DB-INT-001 / FR-DB-ACT-001 read-only outside actions/", () => {
  const outside = sources.filter((f) => !norm(f).includes("/src/actions/"));

  it("uses no non-GET request method", () => {
    const method = /method\s*:\s*["'`](POST|PUT|PATCH|DELETE)["'`]|\.method\s*=\s*["'`](POST|PUT|PATCH|DELETE)|export\s+(?:async\s+)?(?:function|const)\s+(POST|PUT|PATCH|DELETE)\b|\bsendBeacon\b|\bXMLHttpRequest\b/i;
    const offenders = outside.filter((f) => method.test(readFileSync(f, "utf8"))).map(norm);
    expect(offenders).toEqual([]);
  });

  it("does not build a dynamic fetch method (every fetch call states method: \"GET\" or none)", () => {
    const offenders = outside
      .filter((f) => /method\s*:\s*(?!["'`]GET["'`])[^,}\s]/.test(readFileSync(f, "utf8")))
      .map(norm);
    expect(offenders).toEqual([]);
  });
});
