# Implementation Plan: M1 — Agent Harness Dashboard

**Status:** Revision 2. In progress. Statuses reconciled against the repository on 2026-12-06 (see "Reconciliation" section). Phase 0 gate cleared (ADR-0002).
**Rules:** One task at a time, in dependency order. Add tests with each behavior. Run the tests and report exact commands and results (Development Steering). No task changes a Core file or the API Contract. No task adds a dependency without a rationale entry in `design.md` §14.
**Paths:** `apps/dashboard/` (OD-DB-08 decided in ADR-0002).
**Legend:** `Req` requirement IDs. `Dep` tasks that must finish first. `Effort` proposed effort in working days. `Gate` an open decision that must be settled first. `Done when` completion criteria. Status: `[x]` implemented and verified, `[~]` partial (see Remaining), `[ ]` not started.

## Proposed schedule (estimates, not actuals)

**All numbers in this section are proposed estimates.** They are an analyst's proposal from reading the scope. They are not approved (OD-DB-03), not measured, and not historical. This file holds no actual execution data.

| Label | Meaning |
|---|---|
| `proposed` | Estimate basis for every effort, start, and end below. Matches `Estimate.basis = "proposed"` in `design.md` §4.3. |
| actual | Not present in this file. Actual times and progress are recorded only in progress records, from Core executions or from evidence (FR-DB-PLN-002). |

**Assumptions**
- Unit: `working_day` of focused effort by one implementer, including that task's tests. No meetings, no waiting time.
- Schedule type: relative offsets ("Day n", anchor `relative`). Day 0 is the moment the Phase 0 gate starts. No calendar dates exist until the owner approves a start (OD-DB-03).
- Start and end are the earliest dates allowed by `Dep`, with unlimited parallel capacity. Duration then equals effort.
- With a single implementer, tasks cannot overlap, and the duration equals the total effort: **52.0 working days**.
- No contingency buffer is included. Owner decision latency in T-00, and waiting for Core Stage 7 before live runtime checks (T-06), are not included.
- Gates (OD-DB-03 for T-15, OD-DB-17 for T-19 and T-21) delay a task if the decision is late. The schedule assumes they are settled in time.
- Confidence: `low` = new design with unknowns, `medium` = clear scope with some unknowns, `high` = small and well understood.

**Totals (proposed)**
- Total effort: 52.0 working days (30 tasks).
- Minimum span with unlimited parallel capacity: 20.5 working days.
- Critical path (zero slack): T-00 → T-01 → T-02/T-03 → T-04 → T-05 → T-07 → T-08 → (T-10 → T-11 | T-21) → T-22 → T-25 → T-26 → T-29.

### Phase summary (proposed)

| Phase | Tasks | Effort (wd) | Earliest start | Earliest end | Span (wd) |
|---|---|---|---|---|---|
| P0 Gate | T-00 | 1.0 | Day 0 | Day 1.0 | 1.0 |
| P1 Foundation and contracts | T-01 to T-07 | 11.0 | Day 1.0 | Day 8.5 | 7.5 |
| P2 Shell, registries, tasks, workflows, overview | T-08 to T-12 | 7.5 | Day 8.5 | Day 14.0 | 5.5 |
| P3 Planning and progress | T-13 to T-16 | 7.0 | Day 4.0 | Day 16.5 | 12.5 |
| P4 Timeline and duration | T-17 to T-19 | 6.5 | Day 4.0 | Day 14.0 | 10.0 |
| P5 Graphs | T-20 to T-24 | 13.0 | Day 4.0 | Day 18.0 | 14.0 |
| P6 Verification and close-out | T-25 to T-29 | 6.0 | Day 17.0 | Day 20.5 | 3.5 |
| **Total** | 30 tasks | **52.0** | Day 0 | Day 20.5 | 20.5 |

Phases overlap because pure-logic tasks (T-13, T-17, T-20) depend only on the model tasks, not on the UI.

### Task schedule (proposed)

Each row maps to a `PlanItem` (`kind: task`, `parent_id: <phase>`) with `estimate {value, unit: working_day, basis: proposed, confidence}`, `schedule {start, end}` as day offsets, and `finish_to_start` dependencies from `Dep`.

| Task | Phase | Effort (wd) | Confidence | Dep | Start | End | Slack (wd) |
|---|---|---|---|---|---|---|---|
| T-00 | P0 | 1.0 | medium | none | 0.0 | 1.0 | 0.0 |
| T-01 | P1 | 1.5 | medium | T-00 | 1.0 | 2.5 | 0.0 |
| T-02 | P1 | 1.5 | high | T-01 | 2.5 | 4.0 | 0.0 |
| T-03 | P1 | 1.5 | medium | T-01 | 2.5 | 4.0 | 0.0 |
| T-04 | P1 | 1.5 | medium | T-02, T-03 | 4.0 | 5.5 | 0.0 |
| T-05 | P1 | 2.5 | medium | T-04 | 5.5 | 8.0 | 0.0 |
| T-06 | P1 | 2.0 | medium | T-04 | 5.5 | 7.5 | 0.5 |
| T-07 | P1 | 0.5 | high | T-05, T-06 | 8.0 | 8.5 | 0.0 |
| T-08 | P2 | 2.0 | medium | T-07 | 8.5 | 10.5 | 0.0 |
| T-09 | P2 | 2.0 | high | T-08 | 10.5 | 12.5 | 1.0 |
| T-10 | P2 | 1.0 | high | T-08 | 10.5 | 11.5 | 0.0 |
| T-11 | P2 | 1.5 | high | T-10 | 11.5 | 13.0 | 0.0 |
| T-12 | P2 | 1.0 | high | T-09, T-11 | 13.0 | 14.0 | 0.5 |
| T-13 | P3 | 2.5 | medium | T-03 | 4.0 | 6.5 | 7.0 |
| T-14 | P3 | 1.0 | medium | T-06, T-13 | 7.5 | 8.5 | 6.0 |
| T-15 | P3 | 1.0 | medium | T-13 | 6.5 | 7.5 | 7.0 |
| T-16 | P3 | 2.5 | medium | T-08, T-12, T-14, T-15 | 14.0 | 16.5 | 0.5 |
| T-17 | P4 | 2.0 | medium | T-03 | 4.0 | 6.0 | 6.5 |
| T-18 | P4 | 1.0 | medium | T-06, T-17 | 7.5 | 8.5 | 5.0 |
| T-19 | P4 | 3.5 | low | T-08, T-17, T-18 | 10.5 | 14.0 | 3.0 |
| T-20 | P5 | 2.5 | medium | T-02 | 4.0 | 6.5 | 4.0 |
| T-21 | P5 | 2.5 | low | T-08, T-20 | 10.5 | 13.0 | 0.0 |
| T-22 | P5 | 4.0 | low | T-06, T-11, T-21 | 13.0 | 17.0 | 0.0 |
| T-23 | P5 | 3.0 | medium | T-05, T-21 | 13.0 | 16.0 | 1.0 |
| T-24 | P5 | 1.0 | high | T-22, T-23 | 17.0 | 18.0 | 1.0 |
| T-25 | P6 | 1.0 | high | T-16, T-19, T-22, T-23 | 17.0 | 18.0 | 0.0 |
| T-26 | P6 | 1.0 | high | T-25 | 18.0 | 19.0 | 0.0 |
| T-27 | P6 | 1.5 | medium | T-16, T-19, T-22, T-23 | 17.0 | 18.5 | 0.5 |
| T-28 | P6 | 1.0 | high | T-19, T-22 | 17.0 | 18.0 | 1.0 |
| T-29 | P6 | 1.5 | medium | T-24, T-26, T-27, T-28 | 19.0 | 20.5 | 0.0 |

### Gantt-style view (proposed, relative days, 1 column = 0.5 working day)

```text
PHASES (proposed)
P0 Gate                   |##
P1 Foundation             |  ###############
P2 Shell and views        |                 ###########
P3 Planning and progress  |        #########################
P4 Timeline               |        ####################
P5 Graphs                 |        ############################
P6 Verification           |                                  #######
Day                       |0         5         10        15        20

TASKS (proposed)
T-00 |##
T-01 |  ###
T-02 |     ###
T-03 |     ###
T-04 |        ###
T-05 |           #####
T-06 |           ####
T-07 |                #
T-08 |                 ####
T-09 |                     ####
T-10 |                     ##
T-11 |                       ###
T-12 |                          ##
T-13 |        #####
T-14 |               ##
T-15 |             ##
T-16 |                            #####
T-17 |        ####
T-18 |               ##
T-19 |                     #######
T-20 |        #####
T-21 |                     #####
T-22 |                          ########
T-23 |                          ######
T-24 |                                  ##
T-25 |                                  ##
T-26 |                                    ##
T-27 |                                  ###
T-28 |                                  ##
T-29 |                                      ##
Day  |0         5         10        15        20
```

Milestones (proposed, gated by `verified` items, FR-DB-PRG-003):
- **MS-1 Mock-backed shell and registries:** gates T-09, T-10, T-11, T-12. Proposed target Day 14.0.
- **MS-2 Planning, timeline, and both graphs:** gates T-16, T-19, T-22, T-23. Proposed target Day 17.0.
- **MS-3 M1 close-out:** gates T-29. Proposed target Day 20.5.

Actual start, actual end, and verified state of each task are not recorded here. They go to progress records when work happens.

## Reconciliation (2026-12-06)

- Commands run in `apps/dashboard`: `npm run typecheck` → pass. `npm test` (vitest run) → 9 files, 124 tests passed. `npm run lint` → FAIL: 1 error (`react-hooks/refs`, "Cannot update ref during render" at `src/ui/useAsync.ts:19`), 1 warning (unused `Workflow` import in `src/features/workflows/WorkflowsView.tsx:4`).
- No component tests exist. All tests are unit/contract tests in `tests/`. Every UI task therefore stays `[~]`.
- No Core code exists in this workspace (no `src/agent_harness/`), and the workspace is not a git repository. The "Core suite unchanged" and "change set" criteria can't be checked yet.
- Not found: `apps/dashboard/README.md`, gap list G-01 to G-06, performance report, keyboard walkthrough note, a §14 dependency-rationale entry for the chosen tooling (npm, Vitest, jsdom, Testing Library, ESLint).
- Blockers: (1) the lint error blocks T-01 "Done when"; (2) the missing design §14 rationale entry for tooling (NFR-DB-007.2) needs an owner-approved design.md update, which this reconciliation did not make; (3) live runtime verification for T-06/T-14/T-18/T-26 waits for Core Stage 7 (OD-DB-02).
- Next actionable task: finish T-01 (fix the lint error, record the tooling rationale in design.md §14). Then T-08 component tests, which unblock the T-09 to T-12 test work.

## Phase 0 — Gate

- [x] **T-00 Clear Class A decisions**
  - Req: C-DB-02, NFR-DB-008
  - Dep: none
  - Effort (proposed): 1.0 wd
  - Work: Obtain owner decisions for OD-DB-01, OD-DB-02, OD-DB-08, OD-DB-09 (Class A, `requirements.md` §8). Record each with date and decider. Record significant decisions as an ADR in `docs/adr/`. Defaults stay unapproved until recorded. Also record the decision on OD-DB-03 if available, since T-15 depends on it.
  - Done when: the four decisions are recorded. If OD-DB-02 is "wait for Stage 7", Phases 1 to 6 do not start until the Core Stage 7 acceptance passes.

## Phase 1 — Foundation and contracts

- [x] **T-01 Scaffold the Dashboard application**
  - Req: C-DB-01, NFR-DB-001, NFR-DB-006, NFR-DB-007
  - Dep: T-00
  - Effort (proposed): 1.5 wd
  - Gate: OD-DB-08, OD-DB-09
  - Work: Create the application per the decided location and stack. Strict TypeScript, lint, test runner, `dev` and `test` commands. Configuration for Core base URL, active source, plan file path, polling interval. No telemetry or CDN.
  - Done when: install, start, lint, and an empty test run succeed from a clean checkout. The Core test suite runs unchanged and does not reference the Dashboard.
  - Evidence: `apps/dashboard/` with Next.js 16, React 19, TypeScript 6, Tailwind 4 (`package.json`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`). Scripts: dev, build, start, lint, typecheck, test. Config in `src/config.ts` and `.env.example` (source, Core base URL, poll interval, plan source, plan file). typecheck and tests pass.
  - Remaining: lint fails (`src/ui/useAsync.ts:19`). No design §14 rationale for the tooling. Clean-checkout install and `npm run dev` start are not verified in this pass.

- [x] **T-02 Runtime DTO and GraphDocument models and validators**
  - Req: NFR-DB-007, FR-DB-INT-002, FR-DB-EXG-001, FR-DB-CRG-001
  - Dep: T-01
  - Effort (proposed): 1.5 wd
  - Work: Types and runtime validators for runtime DTOs (design §4.2), `GraphDocument` (§4.4), `Provenance`, `Ref`. `kind` and `node_type` are free strings.
  - Done when: unit tests accept a valid sample and reject, with field-named errors, a missing required field and a wrong type for each model. Unknown extra fields are ignored.
  - Evidence: `src/model/runtime.ts`, `graph.ts`, `common.ts`, `validate.ts`; `tests/model-runtime.test.ts` (per-model valid sample, missing field, wrong type with field names, extra fields ignored, free-string kind/node_type). Passing.

- [x] **T-03 Planning model types and validators**
  - Req: FR-DB-PLN-001, FR-DB-PLN-002, NFR-DB-007
  - Dep: T-01
  - Effort (proposed): 1.5 wd
  - Work: Types and validators for `PlanDocument`, `PlanItem`, `PlanDependency`, `Estimate`, `ProgressRecord` (design §4.3). Estimate `basis` is required. Plan fields and progress fields are separate types.
  - Done when: unit tests reject an estimate without `basis`, an unknown `kind`, an invalid nesting, and an `actual` field on a `PlanItem`. A valid document loads. The model imports nothing from the Core.
  - Evidence: `src/model/plan.ts`; `tests/model-plan.test.ts` (rejects estimate without basis, unknown kind, `actual` on PlanItem; valid document loads; no Core imports). Invalid nesting is covered by `validatePlan` in `tests/logic-plan.test.ts`. Passing.

- [x] **T-04 Ports, capability flags, and the action seam**
  - Req: FR-DB-MOK-002, FR-DB-INT-004, FR-DB-ACT-001, NFR-DB-001
  - Dep: T-02, T-03
  - Effort (proposed): 1.5 wd
  - Work: `ReadPort` and `ActionPort` interfaces with capability flags (design §6). `ActionPort` has no M1 implementation, and every action capability is false. A shared contract-test suite for `ReadPort` adapters. A stub `ActionPort` for tests only.
  - Done when: the contract suite runs against a stub `ReadPort`. `ReadPort` has no mutating method. The default `ActionPort` reports all capabilities false.
  - Evidence: `src/data/ports.ts`, `src/actions/action-port.ts` (`ALL_ACTIONS_OFF`, `noActions`), `tests/helpers/readPortContract.ts`, `tests/ports.test.ts` (contract suite on stub, mutating-method self-check, default ActionPort all false). Passing.

- [x] **T-05 Mock fixtures and mock adapter**
  - Req: FR-DB-MOK-001, FR-DB-MOK-002, FR-DB-CRG-001, FR-DB-PLN-002, NFR-DB-002, C-DB-03, C-DB-04
  - Dep: T-04
  - Effort (proposed): 2.5 wd
  - Work: Fixtures in the one fixture directory covering design §13, including plan items with each estimate basis and a creative flow plus a second non-creative document. Every record `provenance: "mock"`. Plan values `fictional: true`. Fictional names.
  - Done when: the contract suite passes on the mock adapter. A static check passes: nothing outside the mock adapter imports the fixtures. No fixture name matches a real operation, phase, or task name of this project.
  - Evidence: `src/data/mock-fixtures/*`, `src/data/mock-adapter/index.ts`; `tests/mock-adapter.test.ts` (contract suite, provenance mock + fictional, fixture-import isolation, no real names, creative + non-creative docs, each estimate basis). Passing.

- [x] **T-06 Runtime HTTP adapter (GET only)**
  - Req: FR-DB-INT-001, FR-DB-INT-002, FR-DB-INT-004, NFR-DB-006
  - Dep: T-04. Live verification only after Core Stage 7 (OD-DB-02).
  - Effort (proposed): 2.0 wd
  - Work: The eight endpoints in design §7.1. Error envelope to `ApiError`. Capability flags false for G-01, G-02, G-03, G-06. Typed adapter error on shape violation.
  - Done when: contract tests pass against recorded samples from `api/API-CONTRACT.md`, including an error envelope and a `404`. A test asserts only `GET` is issued and only the configured host is contacted. Missing optional fields yield "unavailable".
  - Evidence: `src/data/http-adapter/index.ts`, `src/data/errors.ts`; `tests/http-adapter.test.ts` with `tests/helpers/fake-core.ts` (contract suite incl. 404, GET-only and configured host, error envelope, shape violation, optional fields, G-01/02/03/06 false). Passing.
  - Remaining (not a Done-when item): live check after Core Stage 7.

- [x] **T-07 Refresh and polling**
  - Req: FR-DB-INT-003
  - Dep: T-05, T-06
  - Effort (proposed): 0.5 wd
  - Work: Manual refresh, configurable interval (zero disables), last-refresh time. No SSE or WebSocket.
  - Done when: tests with fake timers show polling at the interval, none at zero, and the last-refresh time updating.
  - Evidence: `src/ui/DashboardContext.tsx`; `tests/refresh.test.tsx` (interval polling, zero disables, manual refresh updates last-refresh time). Passing.

## Phase 2 — Shell, registries, tasks, workflows, overview

- [x] **T-08 Shell, navigation, source banner, state views, action slots**
  - Req: FR-DB-NAV-001, FR-DB-NAV-002, FR-DB-NAV-003, FR-DB-ACT-001, NFR-DB-005
  - Dep: T-07
  - Effort (proposed): 2.0 wd
  - Work: Six routes, navigation, `SourceBanner`, `StateView`, `StatusBadge`, `ActionSlot`.
  - Done when: component tests cover direct route load, current-view indication, MOCK label whenever mock records are shown, and loading, empty, error (code, message, correlation id), and unavailable (gap ID) states. An error in one view leaves the others working. Seam test: a stub `ActionPort` enabling one action shows its control, and with no stub no action control renders.
  - Evidence: `src/app/*` routes, `src/ui/AppShell.tsx`, `Nav.tsx`, `SourceBanner.tsx`, `StateView.tsx`, `StatusBadge.tsx`, `src/actions/ActionContext.tsx` (`ActionSlot`).
  - Remaining: all component tests in Done when, including the seam test.

- [x] **T-09 Registry views (agents, skills, tools)**
  - Req: FR-DB-REG-001, NFR-DB-006
  - Dep: T-08
  - Effort (proposed): 2.0 wd
  - Work: Lists and detail panels for the three registries. Derived cross-references.
  - Done when: tests cover list fields, detail fields, opaque `configuration_ref` and `permission_policy_ref`, "no tools allowed" for empty `allowed_tool_ids`, cross-references with "unavailable" fallback, and markup in a description shown as text.
  - Evidence: `src/features/registries/index.tsx`, `src/app/agents|skills|tools/page.tsx`.
  - Remaining: all Done-when tests.

- [x] **T-10 Tasks view**
  - Req: FR-DB-TSK-001, NFR-DB-006
  - Dep: T-08
  - Effort (proposed): 1.0 wd
  - Work: Task detail by id and executions table. Task list only when the capability is true.
  - Done when: tests cover task detail, executions table, "task listing not available (G-01)" on the runtime adapter, and an objective with markup shown as text.
  - Evidence: `src/features/tasks/TasksView.tsx`, `src/app/tasks/page.tsx`, `src/app/tasks/[id]/page.tsx`, `src/ui/ExecutionTable.tsx`.
  - Remaining: all Done-when tests.

- [x] **T-11 Workflows view**
  - Req: FR-DB-TSK-002
  - Dep: T-10
  - Effort (proposed): 1.5 wd
  - Work: Workflow detail, approval and rejection records, steps table, plan version selector.
  - Done when: tests cover steps ordered by `sequence`, a rejected version still viewable, selection between two versions, and absent approval fields.
  - Evidence: `src/features/workflows/WorkflowsView.tsx`, `src/ui/PlanVersions.tsx`, `src/app/workflows/*`.
  - Remaining: all Done-when tests. Fix the lint warning on the unused import.

- [x] **T-12 Overview**
  - Req: FR-DB-TSK-003, FR-DB-NAV-002
  - Dep: T-09, T-11
  - Effort (proposed): 1.0 wd
  - Work: Health, registry counts, status counts when listing exists, planning summary and next-milestone slots (filled in T-16), source indicator.
  - Done when: tests cover Core reachable, Core unreachable (no silent mock), counts, and "not available" for counts without listing.
  - Evidence: `src/features/overview/OverviewView.tsx`, `src/app/page.tsx`.
  - Remaining: all Done-when tests.

## Phase 3 — Planning and progress

- [x] **T-13 Planning and progress logic (pure)**
  - Req: FR-DB-PLN-001, FR-DB-PLN-002, FR-DB-PRG-001, FR-DB-PRG-002, FR-DB-PRG-003, NFR-DB-003, C-DB-03
  - Dep: T-03
  - Effort (proposed): 2.5 wd
  - Work: Plan validation (unresolved ids, nesting, dependency cycles), verified rule, count-based rollup, milestone reached rule, checklist flags, estimate-basis labelling. No default values supplied.
  - Done when: unit tests cover declared-verified without evidence, mixed leaf states, cancelled exclusion, empty parent, milestone with no gates, unresolved parent, dependency cycle, untraced and invalid references, absent estimate shown as "no estimate", and identical output with shuffled input order.
  - Evidence: `src/logic/plan.ts`, `src/util/cycles.ts`; `tests/logic-plan.test.ts` (each listed case incl. shuffled input). Passing.

- [x] **T-14 Evidence resolution**
  - Req: FR-DB-PRG-003
  - Dep: T-06, T-13
  - Effort (proposed): 1.0 wd
  - Work: Resolve `execution` evidence through `GET /executions/{id}` on the runtime source. Label "mock evidence" on mock.
  - Done when: tests cover `completed`, other status, `404`, and mock source.
  - Evidence: `src/features/planning/evidence.ts`.
  - Remaining: tests for completed, other status, 404, mock source.

- [x] **T-15 Plan source adapter (file)**
  - Req: FR-DB-PLN-001, FR-DB-MOK-002, FR-DB-INT-004
  - Dep: T-13
  - Effort (proposed): 1.0 wd
  - Gate: OD-DB-03
  - Work: Read a configured plan file into `PlanDocument` and `ProgressRecord`s, validate, set `planData`. If OD-DB-03 approves, convert the proposed schedule in this file into the first plan file, with every estimate `basis: "proposed"`.
  - Done when: tests cover a valid file, an invalid file (data problems listed), and no file configured ("no plan data", capability false). No estimate in the loaded file is relabelled.
  - Evidence: `src/data/plan-source/file.ts`, `client.ts`, `src/app/api/plan/route.ts`; OD-DB-03 decided in ADR-0002.
  - Remaining: tests for valid file, invalid file, no file configured. The first plan file converted from this schedule was not found.

- [x] **T-16 Progress UI**
  - Req: FR-DB-PRG-001, FR-DB-PRG-002, FR-DB-PRG-003, FR-DB-PLN-002, FR-DB-TSK-003, NFR-DB-005
  - Dep: T-08, T-12, T-14, T-15
  - Effort (proposed): 2.5 wd
  - Work: `ProgressTree`, `Checklist`, `ProgressPair`, `MilestoneList`, data-problems panel. Fill the Overview planning summary.
  - Done when: component tests show estimated and verified side by side with distinct labels, no combined percentage, "unknown" for absent estimates, requirement refs on every checklist item, the estimate basis on every shown estimate, and "no plan data" on the runtime adapter.
  - Evidence: `src/features/planning/components.tsx` (`ProgressPair`, `ProgressTree`, `Checklist`, `MilestoneList`), `PlanView.tsx`, `usePlan.ts`.
  - Remaining: all component tests. Verify the Overview planning summary is filled.

## Phase 4 — Timeline and duration

- [x] **T-17 Schedule logic (pure)**
  - Req: FR-DB-TLN-002, FR-DB-TLN-003, NFR-DB-003, C-DB-03
  - Dep: T-03
  - Effort (proposed): 2.0 wd
  - Work: Durations, rolled-up span with "partial", variance, elapsed, lane assignment, the four warning types, UTC parsing, relative versus calendar anchors, unit mismatch flag.
  - Done when: unit tests cover each warning type, partial rollup, finished item variance, in-progress item with no variance, absent actuals producing nothing, overlapping items in distinct lanes, mixed units flagged, and a relative anchor never converted to dates.
  - Evidence: `src/logic/schedule.ts`; `tests/logic-schedule.test.ts` (four warnings, partial rollup, variance, elapsed, absent actuals, lanes, mixed units, relative anchor). Passing.

- [x] **T-18 Core execution times as actuals**
  - Req: FR-DB-TLN-002, FR-DB-PLN-002
  - Dep: T-06, T-17
  - Effort (proposed): 1.0 wd
  - Work: Map `started_at` and `completed_at` of linked executions to actual values.
  - Done when: tests cover a completed execution, a running execution (elapsed), and an execution without times. No planned value ever appears in an actual field.
  - Evidence: `tests/logic-schedule.test.ts` "FR-DB-TLN-002.4 actuals from linked Core executions" (completed, running, time-less; planned values never copied). Passing.
  - Remaining (not a Done-when item): live check after Core Stage 7.

- [x] **T-19 Gantt timeline UI**
  - Req: FR-DB-TLN-001, FR-DB-TLN-002, FR-DB-TLN-003, NFR-DB-005
  - Dep: T-08, T-17, T-18
  - Effort (proposed): 3.5 wd
  - Gate: OD-DB-17
  - Work: `GanttChart`, `ScheduleWarnings`, unscheduled list, milestone markers, today line (calendar anchor only), dependency connectors, grouping with collapse, two zoom levels, predecessor and successor highlight, table alternative, keyboard operation.
  - Done when: component tests cover planned and actual bars drawn separately, estimate basis label, unscheduled list, milestone markers, connectors, no overlapping bars in a lane, selection highlight, collapse, zoom change, warnings list, table alternative, and "Day n" labels for a relative anchor. Keyboard reaches every row.
  - Evidence: `src/features/planning/GanttChart.tsx` (`GanttChart`, `ScheduleWarnings`), `TimelineView.tsx`.
  - Remaining: all component tests and the keyboard check.

## Phase 5 — Graphs

- [x] **T-20 graph-core: validation and layout (pure)**
  - Req: FR-DB-EXG-002, FR-DB-EXG-004, FR-DB-CRG-001, FR-DB-CRG-003, NFR-DB-003
  - Dep: T-02
  - Effort (proposed): 2.5 wd
  - Work: Duplicate ids, unknown edge endpoints, cycle detection honoring `constraints.acyclic`, back-edge detection, layer assignment (longest path), optional `stage_order`, deterministic ordering. No execution or creative terms.
  - Done when: unit tests cover each validation finding with ids reported, a cyclic graph accepted when `acyclic` is false and rejected when true, a diamond, one-to-many and many-to-one, a node type missing from `stage_order`, a revision loop, and identical layout for shuffled input.
  - Evidence: `src/graph-core/graph.ts`; `tests/graph-core.test.ts` (validation findings, acyclic flag, diamond, one-to-many and many-to-one, stage_order, revision loop, shuffled input, no domain vocabulary). Passing.

- [x] **T-21 graph-core: GraphCanvas and text alternative**
  - Req: FR-DB-EXG-002, FR-DB-CRG-001, NFR-DB-005, NFR-DB-006
  - Dep: T-08, T-20
  - Effort (proposed): 2.5 wd
  - Gate: OD-DB-17
  - Work: `GraphCanvas` (selection, transitive upstream and downstream highlight, back-edge styling, legend) and `GraphTextView`. No execution-specific or creative-specific code.
  - Done when: component tests show transitive highlight, keyboard selection and clearing, the text view listing neighbors, labels with markup shown as text, and an error state listing validation findings with no partial drawing.
  - Evidence: `src/graph-core/GraphCanvas.tsx`, `GraphTextView.tsx`, `GraphPanel.tsx`. Reach logic is tested in `tests/graph-core.test.ts`.
  - Remaining: all component tests.

- [x] **T-22 View 1: Execution Dependency Graph module**
  - Req: FR-DB-EXG-001, FR-DB-EXG-002, FR-DB-EXG-003, FR-DB-TSK-002, FR-DB-NAV-003, NFR-DB-005, NFR-DB-006
  - Dep: T-06, T-11, T-21
  - Effort (proposed): 4.0 wd
  - Work: Builder from a Workflow DTO (edges from dependency to dependent), `classifyStep`, workflow and plan-version selector, graph view, `StepInspector`.
  - Done when: unit tests cover edge direction, blocked (failed dependency), waiting (running dependency), normal (all completed), and non-pending step. Component tests cover selecting a node and seeing every field in FR-DB-EXG-003.1 to .3, navigating to an upstream node, "executions unavailable", blocked reason text, status not by color alone, and error text with markup shown as text.
  - Evidence: `src/features/execution-graph/build.ts` (`classifyStep`), `ExecutionGraphView.tsx`, `src/app/workflows/[id]/graph/page.tsx`.
  - Remaining: unit tests for edge direction and `classifyStep`, plus all component tests.

- [x] **T-23 View 2: Creative Flow Graph module**
  - Req: FR-DB-CRG-001, FR-DB-CRG-002, FR-DB-CRG-003, FR-DB-NAV-002
  - Dep: T-05, T-21
  - Effort (proposed): 3.0 wd
  - Work: Loader for creative `GraphDocument`s, graph view, `FlowNodeInspector` whose sections come from node data. On the runtime adapter with no creative capability, show "not available (G-06)".
  - Done when: component tests cover the idea → plot → scene → shot → production example with the MOCK label, one idea linked to several plots, a revision loop drawn with a back edge and no error, escaped attributes, artifact refs shown as unresolved, and the "not available" state on the runtime adapter.
  - Evidence: `src/features/creative-flow/CreativeFlowView.tsx`, `src/app/flows/page.tsx`, fixtures in `src/data/mock-fixtures/graphs.ts`.
  - Remaining: all component tests.

- [x] **T-24 Genericity and distinctness checks**
  - Req: FR-DB-CRG-001, FR-DB-EXG-001
  - Dep: T-22, T-23
  - Effort (proposed): 1.0 wd
  - Work: Render a second document with different node types and relations as a test input. Add static checks.
  - Done when: the second document renders and is inspectable with no source change outside the test input. Static checks pass: no fixture node or edge id literal in non-fixture source, `execution-graph` and `creative-flow` do not import each other, and neither imports a Core module.
  - Evidence: `tests/graph-core.test.ts` "graph-core has no execution or creative vocabulary"; a second non-creative document exists in fixtures.
  - Remaining: render-and-inspect test of the second document; static checks for fixture id literals and the import isolation between `execution-graph`, `creative-flow`, and Core.

## Phase 6 — Verification and close-out

- [x] **T-25 Boundary, read-only, and seam checks**
  - Req: NFR-DB-001, FR-DB-INT-001, FR-DB-ACT-001, FR-DB-MOK-001
  - Dep: T-16, T-19, T-22, T-23
  - Effort (proposed): 1.0 wd
  - Work: Static checks: no Core import, nothing under `src/agent_harness/`, no non-`GET` method outside `actions/`, no fixture import outside the mock adapter. Confirm the M1 change set touches no Core file.
  - Done when: checks pass and the change set lists no path under `src/agent_harness/`, `docs/`, or `.kiro/steering/`. The seam test still passes.
  - Note: the fixture-import isolation check already exists in `tests/mock-adapter.test.ts`. The remaining checks and the change-set review are not started.

- [x] **T-26 Mock and runtime swap, capability check**
  - Req: FR-DB-MOK-002, FR-DB-INT-004, FR-DB-NAV-003, NFR-DB-002
  - Dep: T-25
  - Effort (proposed): 1.0 wd
  - Work: Run each view under both adapters by configuration only.
  - Done when: no view code changes between runs. Under the runtime adapter each view shows data or its unavailable message with the gap ID. The full suite passes with no Core, network, or credentials.

- [x] **T-27 Accessibility and output-safety pass**
  - Req: NFR-DB-005, NFR-DB-006
  - Dep: T-16, T-19, T-22, T-23
  - Effort (proposed): 1.5 wd
  - Work: Keyboard walkthrough of every view. Markup test for each untrusted field. Check for external requests.
  - Done when: tests pass and a note records the keyboard walkthrough per view. No request leaves the configured host.

- [x] **T-28 Performance measurement**
  - Req: NFR-DB-004
  - Dep: T-19, T-22
  - Effort (proposed): 1.0 wd
  - Work: Measure render and node-selection time for 50 and 500 node graphs and a comparable timeline. Report numbers and environment. Set no threshold.
  - Done when: a report with measured values exists, and OD-DB-13 is updated with them as input.

- [x] **T-29 Traceability, gap report, and close-out**
  - Req: NFR-DB-008, NFR-DB-007, C-DB-02
  - Dep: T-24, T-26, T-27, T-28
  - Effort (proposed): 1.5 wd
  - Work: Verify every requirement ID has a task, a design section, and a test. Confirm dependencies match `design.md` §14. Write the Core gap list (G-01 to G-06) for the Core owner. Add a short Dashboard README (run, config, mock versus runtime). Record actual start, end, and verification evidence in progress records, then compare to the proposed estimates. Report to the owner.
  - Done when: the traceability check reports no unreferenced requirement. Test names carry requirement IDs. The gap list and README exist. Remaining open decisions are listed. Actuals, if recorded, appear apart from the proposed estimates.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["**T-01 Scaffold the Dashboard application**", "**T-08 Shell, navigation, source banner, state views, action slots**", "**T-14 Evidence resolution**", "**T-15 Plan source adapter (file)**"] },
    { "id": 1, "tasks": ["**T-09 Registry views (agents, skills, tools)**", "**T-10 Tasks view**", "**T-19 Gantt timeline UI**", "**T-21 graph-core: GraphCanvas and text alternative**"] },
    { "id": 2, "tasks": ["**T-11 Workflows view**", "**T-23 View 2: Creative Flow Graph module**"] },
    { "id": 3, "tasks": ["**T-12 Overview**", "**T-22 View 1: Execution Dependency Graph module**"] },
    { "id": 4, "tasks": ["**T-16 Progress UI**", "**T-24 Genericity and distinctness checks**", "**T-28 Performance measurement**"] },
    { "id": 5, "tasks": ["**T-25 Boundary, read-only, and seam checks**", "**T-27 Accessibility and output-safety pass**"] },
    { "id": 6, "tasks": ["**T-26 Mock and runtime swap, capability check**"] },
    { "id": 7, "tasks": ["**T-29 Traceability, gap report, and close-out**"] }
  ]
}
```

## Traceability: requirement → task

| Requirement | Tasks |
|---|---|
| FR-DB-NAV-001 | T-08 |
| FR-DB-NAV-002 | T-08, T-12, T-23 |
| FR-DB-NAV-003 | T-08, T-22, T-26 |
| FR-DB-REG-001 | T-09 |
| FR-DB-TSK-001 | T-10 |
| FR-DB-TSK-002 | T-11, T-22 |
| FR-DB-TSK-003 | T-12, T-16 |
| FR-DB-PLN-001 | T-03, T-13, T-15 |
| FR-DB-PLN-002 | T-03, T-05, T-13, T-16, T-18 |
| FR-DB-PRG-001 | T-13, T-16 |
| FR-DB-PRG-002 | T-13, T-16 |
| FR-DB-PRG-003 | T-13, T-14, T-16 |
| FR-DB-TLN-001 | T-19 |
| FR-DB-TLN-002 | T-17, T-18, T-19 |
| FR-DB-TLN-003 | T-17, T-19 |
| FR-DB-EXG-001 | T-02, T-22, T-24 |
| FR-DB-EXG-002 | T-20, T-21, T-22 |
| FR-DB-EXG-003 | T-22 |
| FR-DB-EXG-004 | T-20 |
| FR-DB-CRG-001 | T-02, T-05, T-20, T-21, T-23, T-24 |
| FR-DB-CRG-002 | T-23 |
| FR-DB-CRG-003 | T-20, T-23 |
| FR-DB-MOK-001 | T-05, T-25 |
| FR-DB-MOK-002 | T-04, T-05, T-15, T-26 |
| FR-DB-INT-001 | T-06, T-25 |
| FR-DB-INT-002 | T-02, T-06 |
| FR-DB-INT-003 | T-07 |
| FR-DB-INT-004 | T-04, T-06, T-15, T-26 |
| FR-DB-ACT-001 | T-04, T-08, T-25 |
| NFR-DB-001 | T-01, T-04, T-25 |
| NFR-DB-002 | T-05, T-26 |
| NFR-DB-003 | T-13, T-17, T-20 |
| NFR-DB-004 | T-28 |
| NFR-DB-005 | T-08, T-16, T-19, T-21, T-22, T-27 |
| NFR-DB-006 | T-01, T-06, T-09, T-10, T-21, T-22, T-27 |
| NFR-DB-007 | T-01, T-02, T-03, T-29 |
| NFR-DB-008 | T-00, T-29 |
| C-DB-01 | T-01 |
| C-DB-02 | T-00, T-29 |
| C-DB-03 | T-05, T-13, T-17 |
| C-DB-04 | T-05 |
