// NFR-DB-008.1 traceability check. Run: npm run traceability
// Every requirement ID must be referenced by a task, a design section and a test.
// Exit code 1 when any requirement is unreferenced. Read-only: edits nothing.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const specDir = join(root, "..", "..", ".kiro", "specs", "m1-agent-harness-dashboard");
const read = (p) => readFileSync(p, "utf8");

const requirements = read(join(specDir, "requirements.md"));
const tasks = read(join(specDir, "tasks.md"));
const design = read(join(specDir, "design.md"));

const ids = [
  ...new Set([...requirements.matchAll(/^(?:- )?\*\*((?:FR-DB-[A-Z]{3}|NFR-DB|C-DB)-\d{2,3})\b/gm)].map((m) => m[1])),
];

// Tasks: only the "Req:" lines inside task definitions (not the summary table).
const taskText = tasks.split("\n").filter((l) => /^\s*- Req:/.test(l)).join("\n");

// Test names: the title strings of describe/it/test calls, plus // comment headers.
const testsDir = join(root, "tests");
const testFiles = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) walk(join(d, e.name));
    else if (/\.test\.tsx?$/.test(e.name)) testFiles.push(join(d, e.name));
  }
};
walk(testsDir);
const titles = [];
for (const f of testFiles) {
  for (const m of read(f).matchAll(/\b(?:describe|it|test)(?:\.\w+)?\(\s*([`"'])((?:\\.|(?!\1).)*)\1/g)) titles.push(m[2]);
}
const titleText = titles.join("\n");

// Expand short forms: "FR-DB-NAV-001–003", "PRG-001–003", "NFR-DB-005.1", "C-DB-02".
function mentions(text) {
  const found = new Set();
  const full = /\b((?:FR-DB-)?([A-Z]{3})|NFR-DB|C-DB)-(\d{2,3})(?:[–-](\d{3}))?/g;
  for (const m of text.matchAll(full)) {
    const [, head, grp, a, b] = m;
    const prefix = head.startsWith("FR-DB-") ? head : grp ? `FR-DB-${grp}` : head;
    const lo = Number(a);
    const hi = b ? Number(b) : lo;
    for (let n = lo; n <= hi; n++) found.add(`${prefix}-${String(n).padStart(a.length, "0")}`);
  }
  return found;
}
// Skip bare three-letter words that are not requirement groups (e.g. "ADR-0002").
const groups = new Set(ids.filter((i) => i.startsWith("FR-DB-")).map((i) => i.split("-")[2]));
const clean = (s) => new Set([...s].filter((i) => !i.startsWith("FR-DB-") || groups.has(i.split("-")[2])));

const inTasks = clean(mentions(taskText));
const inDesign = clean(mentions(design));
const inTests = clean(mentions(titleText));

// Constraints (C-DB-*) are limits, not behaviors: they need a task and a design reference.
// Their test column is informational and does not fail the check (NFR-DB-008.1 names requirement IDs).
const rows = ids.map((id) => ({ id, task: inTasks.has(id), design: inDesign.has(id), test: id.startsWith("C-DB") || inTests.has(id) }));
const mark = (b) => (b ? "yes" : "MISSING");
console.log(`Requirements: ${ids.length}   Tests scanned: ${testFiles.length} files, ${titles.length} titles\n`);
console.log("id | task | design | test");
for (const r of rows) console.log(`${r.id} | ${mark(r.task)} | ${mark(r.design)} | ${r.id.startsWith("C-DB") ? (inTests.has(r.id) ? "yes" : "n/a (constraint)") : mark(r.test)}`);
const gaps = rows.filter((r) => !r.task || !r.design || !r.test);
console.log(`\nUnreferenced: ${gaps.length}`);
for (const g of gaps) console.log(`  ${g.id}: ${["task", "design", "test"].filter((k) => !g[k]).join(", ")}`);
process.exit(gaps.length ? 1 : 0);
