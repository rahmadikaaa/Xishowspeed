# M1 Dashboard close-out (T-29)

Spec: `.kiro/specs/m1-agent-harness-dashboard`. This file does not change `requirements.md`, the Core, or the API Contract.

## 1. Traceability (NFR-DB-008.1)

Check: `npm run traceability` (`scripts/traceability.mjs`), also run inside `npm test` (`tests/traceability.test.ts`).

- Source of IDs: the 29 FR, 8 NFR and 4 C-DB headings in `requirements.md` (41 IDs).
- "Task" = the ID appears on a `Req:` line of a task in `tasks.md`.
- "Design" = the ID appears anywhere in `design.md` (§16 maps every group; short forms like `PRG-001–003` are expanded).
- "Test" = the ID appears in a `describe`/`it` title under `tests/`.
- Result: **no unreferenced requirement**. Every FR and NFR has a task, a design reference and a test title.
- Constraints C-DB-01 to C-DB-04 have a task and a design reference. They are limits, not behaviors, so a test title is not required for them. No test title carries a C-DB ID except incidental data in `logic-plan.test.ts`, which is not counted.
- Limits of the check: it works at requirement level, not sub-criterion level (`.1`, `.2`). A test title naming the ID proves a reference exists, not that every sub-criterion is covered.
- Two gaps were found and closed by this task: `NFR-DB-002` and `NFR-DB-008` had no test title. `tests/traceability.test.ts` adds them.

### Dependencies versus design §14

`design.md` §14 listed only Vitest, jsdom, Testing Library, ESLint and npm. `package.json` also holds `typescript`, `@types/*`, `tailwindcss`, `postcss`, `@tailwindcss/postcss` and `@vitejs/plugin-react`. Rationale rows for those were added to §14 (NFR-DB-007.2). Runtime dependencies are `next`, `react`, `react-dom` only.

## 2. Core gap list for the Core owner (G-01 to G-06)

The Dashboard records these and does not fix them (C-DB-02, OD-DB-06). Under the runtime source each affected capability flag is false and the view shows "not available from the current source" with the gap ID.

| Gap | Need | Current Core state | Dashboard behavior now | Owner action |
|---|---|---|---|---|
| G-01 | List tasks | Only `POST /tasks`, `GET /tasks/{id}` | Tasks list and Overview task counts say "not available (G-01)". Task detail by id works. | Decide on a list endpoint under an ADR. |
| G-02 | List workflows, and workflows of a task | Only `GET /workflows/{id}` | Workflows list says "not available (G-02)". Workflow detail by id works. | Same. |
| G-03 | Query events | No events endpoint | No event view. Flag `queryEvents` false. | Same. |
| G-04 | Step-level timestamps | Steps have none. Executions have `started_at`, `completed_at`. | Timeline actuals use Core executions only. | Decide whether steps need timestamps. |
| G-05 | Planning data | Not in the Domain Model | Not needed in the Core: OD-DB-03 keeps it Dashboard-side in `plan/m1-plan.json`. Runtime shows "no plan data" when the plan source is `none`. | None required, unless the owner moves plan data into the Core. |
| G-06 | Creative flow structure, artifact read | No creative entities, no artifact read endpoint | Creative graph runs on labelled mock data only. `artifact_refs` show "unresolved". | Decide owner and source of creative data (OD-DB-07). |

## 3. Open decisions

Resolved in ADR-0002 (`docs/adr/`, accepted 2026-12-06): OD-DB-01, 02, 03, 08, 09, 17.
Note: `.kiro/specs/m1-agent-harness-dashboard/decisions.md` is an earlier T-00 record. It says OD-DB-03 was undecided and no plan file exists. ADR-0002 supersedes it, and `plan/m1-plan.json` now exists. `decisions.md` was left unedited.

Still open (Class C, each with its stated default behavior in force):

| ID | Decision | Behavior in M1 |
|---|---|---|
| OD-DB-05 | What counts as verification evidence | Source-declared plus an evidence reference (FR-DB-PRG-002, 003). |
| OD-DB-06 | Core gaps G-01 to G-06 | Section 2. |
| OD-DB-07 | Owner and source of creative flow data | Mock only. |
| OD-DB-10 | Operational actions | Read-only. Seam in place (FR-DB-ACT-001). |
| OD-DB-11 | Rollup weighting | Count-based. |
| OD-DB-12 | Core supplies "blocked" and "waiting" | Display derivation in the Dashboard. |
| OD-DB-13 | Performance thresholds | Measure only. Numbers below. |
| OD-DB-14 | Default source when Core unreachable | "Not connected", no silent mock. |
| OD-DB-15 | Duration unit and calendar | Each estimate declares its unit. Proposed estimates use `working_day`. |
| OD-DB-16 | Pagination and filtering | No list endpoints used. |

Also still open from ADR-0002: package manager, Node pin and test tooling were chosen by the implementer (npm, Node >= 20.9, Vitest + jsdom). They are recorded with rationale in `design.md` §14. The owner has not explicitly confirmed them.

### OD-DB-13 input

Full numbers, method and environment: `docs/performance-report.md`. Medians in jsdom, not a real browser:

| View | 50 | 500 |
|---|---|---|
| GraphCanvas render / select (ms) | 25.2 / 13.8 | 127.4 / 73.8 |
| GanttChart render / select (ms) | 18.5 / 5.6 | 121.9 / 40.9 |

Render and select grow about 5x to 7x for a 10x size increase. No threshold is proposed here. `requirements.md` §8 was not edited, so OD-DB-13 stays listed there as open and this file is the place that holds the numbers.

## 4. Proposed versus actual effort

Proposed effort is in `tasks.md` (52.0 working days, 30 tasks). **No actual start, end or effort per task was recorded during M1 execution, so there is nothing to compare.** No actuals are invented here. The proposed values stay unchanged in `tasks.md`.

## 5. Not verified

- The runtime adapter against a live Core. The repository has no Core (`src/agent_harness/` absent). Verification waits for Core Stage 7 (OD-DB-02).
- Real-browser behavior: accessibility, rendering and timings were measured in jsdom only. The network panel of a built app was not inspected.
- NFR-DB-001.3 change-set review ("the M1 change set touches no Core file"): the workspace is not a git repository, so no diff could be produced. The static boundary tests pass. The review remains for the owner.
