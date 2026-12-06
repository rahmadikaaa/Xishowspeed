# Dashboard performance report (NFR-DB-004.1, T-28)

Measurement only. No threshold applies (OD-DB-13). These numbers are input to that decision, not a pass/fail result.

## Environment

- Runner: Vitest 5.1.2 with **jsdom** (not a real browser). No layout, paint, or GPU work is included. Absolute values will differ in a browser.
- Node v24.18.0, Windows, run on a developer machine (not isolated; other load not controlled).
- Statistic: median of 7 runs after 1 discarded warm-up run. Numbers are indicative and vary between runs (the first Gantt run in this session was several times slower, 825 ms at 500 tasks, while the machine was busy).

## Method

Test file: `tests/perf.test.tsx`. It contains no timing assertions, so it cannot fail on speed.

- Graph fixture: layered DAG, 10 nodes per layer, 2 incoming edges per non-root node (50 nodes / 80 edges, 500 nodes / 980 edges).
- Gantt fixture: one operation plus N scheduled tasks (3-day bars), dependency on every second consecutive pair.
- `layout` = `layoutGraph`. `render` = mount of `GraphCanvas` (or `GanttChart`). `select` = one click on the middle node/row, including React re-render and highlight computation. Gantt `buildSchedule` is timed separately.

## Results (ms, median)

| View | Size | Layout / buildSchedule | Render | Select |
|---|---|---|---|---|
| GraphCanvas | 50 nodes | 0.3 | 25.2 | 13.8 |
| GraphCanvas | 500 nodes | 8.7 | 127.4 | 73.8 |
| GanttChart | 50 tasks | 0.5 | 18.5 | 5.6 |
| GanttChart | 500 tasks | 5.8 | 121.9 | 40.9 |

Render and select grow about 5x to 7x for a 10x size increase. Layout/schedule logic is small next to DOM rendering.

## Reproduce

From `apps/dashboard`:

```
npx vitest run tests/perf.test.tsx --reporter=verbose --silent=false
```

Without `--silent=false` the test passes and the numbers are not printed. The test also runs in `npm test`.
