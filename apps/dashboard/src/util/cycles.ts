/** Strongly connected components with a cycle: size > 1, or a self-loop. Deterministic (sorted ids). */
export function findCycles(nodes: string[], edges: [string, string][]): string[][] {
  const ids = [...new Set(nodes)].sort();
  const known = new Set(ids);
  const adj = new Map<string, string[]>(ids.map((n) => [n, []]));
  for (const [a, b] of [...edges].sort((x, y) => x[0].localeCompare(y[0]) || x[1].localeCompare(y[1])))
    if (known.has(a) && known.has(b)) adj.get(a)!.push(b);
  let index = 0;
  const idx = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const out: string[][] = [];
  // Iterative Tarjan: recursion depth would grow with graph size.
  for (const root of ids) {
    if (idx.has(root)) continue;
    const work: [string, number][] = [[root, 0]];
    while (work.length) {
      const [v, i] = work[work.length - 1];
      if (i === 0) {
        idx.set(v, index);
        low.set(v, index);
        index++;
        stack.push(v);
        onStack.add(v);
      }
      const next = adj.get(v)!;
      if (i < next.length) {
        work[work.length - 1][1]++;
        const w = next[i];
        if (!idx.has(w)) work.push([w, 0]);
        else if (onStack.has(w)) low.set(v, Math.min(low.get(v)!, idx.get(w)!));
      } else {
        work.pop();
        if (work.length) {
          const p = work[work.length - 1][0];
          low.set(p, Math.min(low.get(p)!, low.get(v)!));
        }
        if (low.get(v) === idx.get(v)) {
          const comp: string[] = [];
          let w: string;
          do {
            w = stack.pop()!;
            onStack.delete(w);
            comp.push(w);
          } while (w !== v);
          if (comp.length > 1 || adj.get(v)!.includes(v)) out.push(comp.sort());
        }
      }
    }
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}