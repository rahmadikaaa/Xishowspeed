export const NODE_TYPES = ["task", "milestone", "approval"] as const;
export type NodeType = (typeof NODE_TYPES)[number];
/** One node. `after` lists the keys it depends on: none = starts in parallel, one = sequential, many = join. */
export interface WorkflowNode { key: string; type: NodeType; title: string; after: string[]; x: number; y: number }
export const KEY_RE = /^[\w-]{1,40}$/;
/** Returns every problem found; an empty list means the workflow can be saved and generated. */
export function validateWorkflow(nodes: readonly WorkflowNode[]): string[] {
  const errors: string[] = [];
  const keys = new Set<string>();
  for (const n of nodes) {
    if (!KEY_RE.test(n.key)) errors.push(`Kunci "${n.key}" tidak valid (huruf, angka, - dan _ saja).`);
    else if (keys.has(n.key)) errors.push(`Kunci "${n.key}" dipakai lebih dari sekali.`);
    keys.add(n.key);
    if (!n.title.trim()) errors.push(`Node "${n.key}" belum punya judul.`);
  }
  for (const n of nodes) {
    for (const d of n.after) {
      if (d === n.key) errors.push(`Node "${n.key}" bergantung pada dirinya sendiri.`);
      else if (!keys.has(d)) errors.push(`Node "${n.key}" bergantung pada "${d}" yang tidak ada.`);
    }
  }
  // Kahn's algorithm over the valid edges: whatever cannot be ordered sits on or behind a loop.
  const left = new Map(nodes.map((n) => [n.key, n.after.filter((d) => d !== n.key && keys.has(d))]));
  for (let moved = true; moved; ) {
    moved = false;
    for (const [k, deps] of left) if (deps.every((d) => !left.has(d))) { left.delete(k); moved = true; }
  }
  if (left.size) errors.push(`Ketergantungan melingkar pada: ${[...left.keys()].join(", ")}.`);
  return errors;
}
/** Columns by longest dependency chain, rows by order. Used when a source (Markdown) has no positions. */
export function autoLayout(nodes: readonly Omit<WorkflowNode, "x" | "y">[]): WorkflowNode[] {
  const by = new Map(nodes.map((n) => [n.key, n]));
  const depth = new Map<string, number>();
  const of = (k: string, seen: Set<string>): number => {
    if (depth.has(k)) return depth.get(k)!;
    if (seen.has(k)) return 0; // loop: validateWorkflow reports it
    seen.add(k);
    const d = Math.max(-1, ...(by.get(k)?.after ?? []).filter((a) => by.has(a)).map((a) => of(a, seen))) + 1;
    depth.set(k, d);
    return d;
  };
  const rows = new Map<number, number>();
  return nodes.map((n) => {
    const col = of(n.key, new Set());
    const row = rows.get(col) ?? 0;
    rows.set(col, row + 1);
    return { ...n, x: 20 + col * 200, y: 20 + row * 90 };
  });
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
/**
 * Markdown format (one node per list item):
 *   # Workflow name
 *   - [task] Write script (id: script)
 *   - Storyboard (id: sb; after: script)         <- type defaults to task; `after` is comma separated
 *   - [approval] Approve storyboard (after: sb)
 *   - [milestone] Ready (after: approval-1, other)
 * No `after` = parallel start. Without `id`, a key is made from the title. Other lines are ignored.
 */
export function parseWorkflowMarkdown(md: string): { name: string; nodes: WorkflowNode[] } {
  let name = "";
  const raw: Omit<WorkflowNode, "x" | "y">[] = [];
  for (const line of md.split(/\r?\n/)) {
    const h = /^#\s+(.+?)\s*$/.exec(line);
    if (h) { name ||= h[1]!; continue; }
    const m = /^\s*[-*]\s+(?:\[[ xX]\]\s+)?(?:\[(task|milestone|approval)\]\s+)?(.+?)\s*$/.exec(line);
    if (!m) continue;
    let title = m[2]!;
    let key = "";
    let after: string[] = [];
    const meta = /\(([^()]*\b(?:id|after)\s*:[^()]*)\)$/.exec(title);
    if (meta) {
      title = title.slice(0, meta.index).trim();
      for (const part of meta[1]!.split(";")) {
        const [k, ...v] = part.split(":");
        const val = v.join(":").trim();
        if (k!.trim() === "id") key = val;
        if (k!.trim() === "after") after = val.split(",").map((s) => s.trim()).filter(Boolean);
      }
    }
    raw.push({ key: key || slug(title), type: (m[1] as NodeType | undefined) ?? "task", title, after });
  }
  return { name, nodes: autoLayout(raw) };
}
