# M1 — Agent Harness Dashboard: Design

**Status:** Revision 2, draft for approval. Design only; no application code exists or is written by this spec.
**Requirements:** `requirements.md` (IDs cited as FR-DB-*, NFR-DB-*, OD-DB-*, G-*).
**Marking:** items that depend on an unresolved decision are tagged **[OD-DB-nn]**. Folder and library names are placeholders until OD-DB-08, 09, 17 are decided.

## 1. Position and boundary

```mermaid
flowchart LR
    OP[Operator] --> DASH
    subgraph DASH[Dashboard apps/dashboard — control plane, not a Core module]
        VIEWS[Views + ActionSlots] --> RP[ReadPort]
        VIEWS -. "reserved, M1: none" .-> AP[ActionPort]
        RP --> HTTP[HTTP adapter]
        RP --> MOCK[Mock adapter + labelled fixtures]
        RP --> PLAN[Plan source: file adapter]
    end
    HTTP -- "HTTP/JSON GET only (localhost)" --> API[Core API /api/v1]
    AP -. "future: existing mutating routes" .-> API
    subgraph CORE[Core — unchanged, five modules]
        API --> M1[Agent & Skill Runtime]
        API --> M2[Task & Execution Engine]
        API --> M3[Orchestration Engine]
        API --> M4[Context & Memory Engine]
        API --> M5[Tool Integration Layer]
    end
```

Rules (NFR-DB-001, FR-DB-INT-001, FR-DB-ACT-001):
- No Dashboard code under `src/agent_harness/`, no import from it.
- M1 issues `GET` only. Plan data is read from a Dashboard-side source and never written to the Core.
- Pure functions (rollup, layering, blocked classification) derive display values. They never decide a lifecycle outcome.
- The planning model touches no Core module. The five modules are unchanged.

## 2. Proposed layout

Placeholder pending OD-DB-08, 09, 17.

```text
apps/dashboard/
  src/
    app/                      # routes: /, /agents, /skills, /tools, /tasks, /workflows
    features/
      overview/  agents/  skills/  tools/  tasks/  workflows/
      planning/               # progress tree, checklist, milestones, gantt, warnings
      execution-graph/        # View 1: builder, classifyStep, view, inspector
      creative-flow/          # View 2: view, inspector
    graph-core/               # GraphDocument schema, validate, layout, renderer primitive (shared, no view logic)
    model/                    # types + runtime validators: RuntimeDTO, PlanDocument, ProgressRecord, GraphDocument
    logic/                    # pure functions: plan-validate, rollup, schedule, warnings
    data/
      ports.ts                # ReadPort, ActionPort, capabilities
      http-adapter/           # runtime adapter (GET only)
      plan-source/            # file adapter for PlanDocument [OD-DB-03]
      mock-adapter/
      mock-fixtures/          # ONLY place with fixture data; imported only by mock-adapter
    actions/                  # ActionSlot, action registry (empty in M1)
    ui/                       # SourceBanner, StateView, StatusBadge
  tests/
```

`features/execution-graph` and `features/creative-flow` import only from `graph-core`, `model`, `ui`, and `data`. They do not import each other (FR-DB-CRG-001.1, enforced by a static check).

## 3. UI structure

### 3.1 Shell
- Left navigation with the six views (FR-DB-NAV-001).
- Top bar: `SourceBanner` (source, MOCK label, last refresh, refresh) (FR-DB-NAV-002, INT-003).
- Content area uses `StateView` for loading, empty, error, unavailable (FR-DB-NAV-003).

### 3.2 Views and routes

| Route | Content | Requirements |
|---|---|---|
| `/` Overview | Health, counts, planning summary, next milestone, links to Plan and Timeline | FR-DB-TSK-003 |
| `/agents`, `/skills`, `/tools` | Registry lists and detail | FR-DB-REG-001 |
| `/tasks` | Task detail and executions | FR-DB-TSK-001 |
| `/workflows` | Workflow detail, plan version selector, steps | FR-DB-TSK-002 |
| `/workflows/:id/graph` | **View 1: Execution Dependency Graph** | FR-DB-EXG-* |
| `/` → Plan, Timeline sub-pages | Progress tree, checklist, milestones; Gantt | FR-DB-PLN-*, PRG-*, TLN-* |
| `/workflows` → Flows sub-page | **View 2: Creative Flow Graph** | FR-DB-CRG-* |

The six top-level views remain the navigation set. Sub-pages can move without changing requirements.

### 3.3 Components

| Component | Responsibility | Requirements |
|---|---|---|
| `SourceBanner`, `StateView`, `StatusBadge` | Source, states, status text+icon+color | NAV-002, NAV-003, NFR-DB-005 |
| `RegistryList`, `DetailPanel` | Agents, skills, tools | REG-001 |
| `ExecutionTable` | Executions of task or step | TSK-001, EXG-003 |
| `ProgressTree`, `Checklist`, `ProgressPair`, `MilestoneList` | Planning and progress | PRG-001–003 |
| `GanttChart`, `ScheduleWarnings` | Timeline | TLN-001–003 |
| `GraphCanvas` (in `graph-core`) | Renders a laid-out `GraphDocument`. Knows nothing of execution or creative semantics | EXG-001/002, CRG-001 |
| `ExecutionGraphView`, `StepInspector` | View 1 | EXG-001–003 |
| `CreativeFlowView`, `FlowNodeInspector` | View 2 | CRG-001–003 |
| `GraphTextView`, table alternative | Text alternatives | NFR-DB-005.3 |
| `ActionSlot` | Renders an action control only when its capability is true. M1: always empty | ACT-001 |

## 4. Data models

Schema sketches. All have runtime validators (NFR-DB-007). Field names are proposals.

### 4.1 Common
```text
Provenance = "runtime" | "mock"
Ref        = { entity_type: string, entity_id: string }
```

### 4.2 Runtime DTOs
Mirror `api/API-CONTRACT.md` and `domain/DOMAIN-MODEL.md`. Fields the contract does not guarantee are optional.

| DTO | Fields |
|---|---|
| Health | status, service, version |
| Agent | id, name, description, capabilities, configuration_ref, allowed_tool_ids, status |
| Skill | id, name, description, version, status, input_schema?, output_schema? |
| Tool | id, name, description, input_schema, output_schema, permission_policy_ref, status |
| Task | task_id, objective, status, created_at, updated_at?, active_workflow_ref? |
| Workflow | workflow_id, task_id, plan_version, status, approved_at?, approved_by?, rejected_at?, rejected_by?, steps[] |
| WorkflowStep | step_id, name, objective, sequence, depends_on[], agent_id, skill_ids[], status |
| Execution | execution_id, task_id, workflow_step_id?, agent_id, status, attempt, started_at?, completed_at?, result_ref?, error_code?, error_message?, loaded_skills[{skill_id, skill_version}] |
| ApiError | code, message, correlation_id |

### 4.3 Planning data model **[OD-DB-03, OD-DB-05, OD-DB-15]**

The planning model is a Dashboard-side read model. It names no Core entity and adds no Core module, endpoint, or table. It links to the Core only through `evidence_refs`. It has two documents so that plan and actual stay apart (FR-DB-PLN-002).

```text
PlanDocument {                          # what is planned or proposed
  id, title, provenance,
  anchor: { kind: "relative" }                         # schedule in "Day n" offsets
        | { kind: "calendar", start_date: ISO date },  # only when the owner approves a start
  items: PlanItem[],
  dependencies: PlanDependency[]
}
PlanItem {
  id,
  kind: "operation" | "phase" | "milestone" | "task",
  title, parent_id?,                    # operation > phase > (milestone | task)
  requirement_refs: string[],           # required for kind=task
  estimate?: Estimate,
  schedule?: { start, end },            # day offset (relative) or ISO date (calendar)
  target?: day offset | ISO date,       # kind=milestone
  gates: string[],                      # kind=milestone: item ids that must be verified
  fictional?: boolean                   # mock values only
}
PlanDependency { id, from_id, to_id, type: "finish_to_start" }   # to starts after from ends
Estimate {
  value: number, unit: string,          # e.g. "working_day"
  basis: "proposed" | "approved" | "rolled_up",
  confidence?: "low" | "medium" | "high",
  proposed_by?: string, source_note?: string
}

ProgressRecord {                        # what is observed or verified; one per PlanItem at most
  item_id,
  status: "not_started" | "in_progress" | "done" | "cancelled",
  estimated_percent?: number,           # declared by a source, never computed
  verification?: { state: "unverified" | "verified" | "failed", verified_at? },
  evidence_refs: Ref[],                 # e.g. execution, event
  actual?: { start?: ISO, end?: ISO },  # from a Core execution or a record with evidence
  provenance
}
```

Rules:
1. `PlanItem.estimate` and `schedule` are proposals or approved plan values. They are never copied into `actual`.
2. `actual` is read from linked Core executions (`started_at`, `completed_at`) or from a `ProgressRecord` that carries evidence.
3. `basis: "proposed"` is shown as "proposed" everywhere an estimate appears. The Dashboard never promotes it.
4. `rolled_up` is computed by the Dashboard (design §9.2) and labelled "partial" when children lack data.
5. Hierarchy: `operation` has `phase` children. A `phase` has `task` and `milestone` children. Other nestings are reported as data problems.
6. Dependencies connect items of kind `task`, `phase`, or `milestone`. A cycle is a data problem.
7. Units must match to compare. Mixed units are flagged, not converted.

Where the data comes from **[OD-DB-03]**: a structured plan file in this repository read by the `plan-source` adapter (recommended, unapproved). The proposed estimates in `tasks.md` §"Proposed schedule" are written in the same shape (item id, estimate, schedule offsets, dependencies) so they can be loaded as the first `PlanDocument` once approved. The runtime source supplies no plan data until then.

### 4.4 GraphDocument
```text
GraphDocument {
  id, kind: string, title, provenance,
  constraints: { acyclic: boolean },
  stage_order?: string[],
  nodes: GraphNode[], edges: GraphEdge[]
}
GraphNode { id, label, node_type: string, status?, attributes: Record<string, string|number|boolean>,
            artifact_refs?: Ref[], sort_key?: number }
GraphEdge { id, from, to, relation?: string }
```
- `kind`, `node_type`, `relation` are free strings. No creative-type list exists in code.
- No coordinates are stored. Layout is derived.
- The Execution Dependency Graph and the Creative Flow Graph are different documents with different producers. Neither is derived from the other (FR-DB-CRG-001.1).

### 4.5 Derived view models (never stored, never sent to the Core)
`ProgressRollup`, `ScheduleRow {item, plannedBar?, actualBar?, lane, warnings[]}`, `StepDisplayState = blocked|waiting|normal` with reasons, `LaidOutGraph`.

## 5. Data flow

```mermaid
sequenceDiagram
    participant V as View
    participant RP as ReadPort
    participant L as logic (pure)
    participant S as Core API / plan file / fixtures
    V->>RP: request(entity, params)
    RP->>S: GET (runtime) | read plan file | read fixture
    S-->>RP: JSON or error envelope
    RP->>RP: validate shape, tag provenance
    RP-->>V: typed result or AdapterError
    V->>L: derive (rollup, schedule, layers, blocked)
    L-->>V: display model
    V-->>V: render with source banner and state view
```

## 6. Ports and capabilities

```text
ReadPort {
  capabilities: { listTasks, listWorkflows, queryEvents, planData, creativeGraph, artifactRead }
  health(), listAgents(), listSkills(), listTools()
  getTask(id), getTaskExecutions(id), getWorkflow(id), getExecution(id)
  listTasks?(), listWorkflows?(taskId?)
  getPlanDocument?(), getProgressRecords?()
  getCreativeGraph?(id)
  getArtifact?(id)
}
ActionPort {                          # reserved; no M1 implementation
  capabilities: { createTask, createPlan, approvePlan, rejectPlan, executeWorkflow, cancelExecution }  # all false in M1
  run(action, params): ActionResult
}
```

| Adapter | ReadPort capabilities in M1 |
|---|---|
| HTTP (runtime) | `listTasks`, `listWorkflows`, `queryEvents`, `creativeGraph`, `artifactRead` false (G-01 to G-03, G-06). `planData` false until OD-DB-03 |
| Plan source (file) | `planData` true when a plan file is configured [OD-DB-03] |
| Mock | All true, every record `provenance: "mock"` |

A view reads the capability. If false it shows the unavailable state with the gap ID (FR-DB-NAV-003.4).

## 7. Runtime integration

### 7.1 Endpoint map

| Feature | Endpoint |
|---|---|
| Overview health | `GET /health` |
| Registries | `GET /agents`, `GET /skills`, `GET /tools` |
| Task detail, executions | `GET /tasks/{task_id}`, `GET /tasks/{task_id}/executions` |
| Workflow, execution graph | `GET /workflows/{workflow_id}` |
| Execution detail, evidence | `GET /executions/{execution_id}` |

No other endpoint is called in M1 (FR-DB-INT-001).

### 7.2 Errors
- Error envelope maps to `ApiError`. Views show code, message, `correlation_id` (NAV-003.2).
- `404` on a reference (evidence, workflow) is a normal state in that item.
- Core unreachable: "Core not reachable", no silent mock **[OD-DB-14]**.
- A `failed` workflow is a successful read (API Contract §5).

### 7.3 Configuration
Core base URL, active source, plan file path, polling interval. No credentials (D9).

### 7.4 Gap effects

| Gap | Behavior until closed |
|---|---|
| G-01 | Tasks view opens by id. Overview task counts "not available". |
| G-02 | Workflow reached from a task's active workflow reference or by id. |
| G-03 | No event feed. Evidence uses `GET /executions/{id}`. |
| G-04 | Step actuals come from linked executions. |
| G-05 | Plan data from the plan source [OD-DB-03]. No Core change. |
| G-06 | Creative graph from mock only. Artifact refs unresolved. |

## 8. Progress behavior (FR-DB-PRG-*)

1. Estimated progress: the item's declared `estimated_percent` or "unknown". No averaging of children.
2. Verified Plan Task: `verification.state == "verified"` and at least one evidence ref. Otherwise declared-verified shows "unverified (no evidence)".
3. Parent verified: verified leaves over non-cancelled leaves. No leaves: "no work items" [OD-DB-11].
4. Evidence (runtime): `execution` refs go through `GET /executions/{id}`. Not `completed` or `404`: "evidence not confirmed". Mock: "mock evidence".
5. Milestone reached iff `gates` non-empty and all verified.
6. Checklist flags: "untraced", "invalid reference".
7. Data problems panel: unresolved ids, nesting errors, dependency cycles.
8. `ProgressPair` always shows "Estimated (declared)" and "Verified (evidenced)". No combined percentage.

## 9. Timeline behavior (FR-DB-TLN-*)

### 9.1 Layout
- One row per item. Planned bar from `schedule`. Actual bar from `ProgressRecord.actual` or linked executions, drawn distinctly on the same row. Absent data draws nothing.
- Estimate basis label (`proposed`, `approved`, `rolled_up`) on every planned bar's tooltip and in the text table.
- Items without both schedule values go to "Unscheduled".
- Milestones are markers. "Today" line only when `anchor.kind == "calendar"`. A relative anchor shows "Day n" and is never converted to dates.
- Overlap: interval-greedy lane assignment ordered by start, then id. Overlapping bars never share a lane.
- Dependencies: connectors from predecessor end to successor start. Selection highlights both sides.

### 9.2 Calculations (pure)
- Planned duration = `schedule.end − schedule.start`.
- Rolled-up span for phase or operation without a declared estimate = `max(end) − min(start)` over dated children, "partial" if any child lacks dates.
- Actual duration = `actual.end − actual.start` when both exist.
- Variance = actual − estimated duration, only when finished and units match. In progress: elapsed, no variance.
- Linked Core execution actuals: `started_at`, `completed_at` from `GET /tasks/{id}/executions`.

### 9.3 Warnings
End before start, child outside parent, successor starts before predecessor ends, dependency cycle. Listed with ids, never auto-corrected (TLN-003).

### 9.4 Interaction
Two zoom levels, group collapse, keyboard row navigation, table alternative.

## 10. Graph behavior

### 10.1 Two views, one set of primitives

```mermaid
flowchart LR
    WF[Workflow DTO] --> B1[execution-graph builder]
    CF[Creative flow document] --> B2[creative-flow loader]
    B1 --> V1[ExecutionGraphView + StepInspector]
    B2 --> V2[CreativeFlowView + FlowNodeInspector]
    V1 --> GC[graph-core: validate, layout, GraphCanvas]
    V2 --> GC
```

- `graph-core` knows only `GraphDocument`. It holds validation, layout, and the renderer primitive. It has no execution or creative terms.
- `execution-graph` holds the workflow-to-`GraphDocument` builder, `classifyStep`, and the step inspector.
- `creative-flow` holds the loader and the node inspector. It has no creative type list.
- The two feature modules do not import each other and do not share a data source method. Each has its own route (FR-DB-CRG-001.1).

### 10.2 Validation (EXG-004)
Duplicate ids, edges to unknown nodes, cycle if `acyclic`. Any finding gives an error state listing the findings. No partial drawing.

### 10.3 Layout (deterministic)
1. If `stage_order` exists, listed node types use it as the layer key. Otherwise layer = longest path from a root. Unlisted types use the topological layer.
2. With `acyclic = false`, back edges are found by depth-first search, excluded from layering, and drawn styled.
3. Within a layer: `sort_key`, `sequence`, then `id`.

Layout stays in `graph-core` as pure code. A library, if chosen, replaces only rendering [OD-DB-17].

### 10.4 Execution graph specifics
```text
classifyStep(step, stepsById):
  if step.status != "pending": normal
  failedLike = deps with status in {failed, skipped, cancelled}
  nonTerminal = deps not in {completed, failed, skipped, cancelled}
  if failedLike: blocked (reasons = failedLike)
  elif nonTerminal: waiting (reasons = nonTerminal)
  else: normal
```
Display-only [OD-DB-12]. Selecting a node highlights transitive upstream and downstream. The inspector shows step fields, neighbors, executions (via task executions filtered by `workflow_step_id`, detail via `GET /executions/{id}`), loaded skills with versions, and error text.

### 10.5 Creative flow specifics
Inspector shows id, label, `node_type`, `attributes` (escaped text), edges with `relation`, `artifact_refs` as opaque ids, provenance. `stage_order` and `constraints.acyclic` come from the document. Revision loops are drawn when `acyclic` is false.

### 10.6 Text alternative
`GraphTextView` lists each node with neighbors and statuses (NFR-DB-005.3).

## 11. Future operational actions (extension seam)

M1 does not implement actions. This section fixes the structure so they can be added without restructuring (FR-DB-ACT-001).

Structure in M1:
- `ActionPort` is a separate interface from `ReadPort`. Only the `actions/` module may import `ActionPort`.
- Views place `ActionSlot` where an action will live: plan review (approve, reject), task detail (create plan), workflow detail (execute), execution detail (cancel).
- `ActionSlot` renders nothing when its capability is false. All are false in M1.
- A static check (NFR-DB-001) blocks any other module from issuing a non-`GET` request.

Mapping of future actions to existing Core routes (no new routes assumed):

| Action | Existing route | Note |
|---|---|---|
| Create task | `POST /tasks` | |
| Create plan | `POST /tasks/{id}/plans` | `409` if a workflow is already active |
| Approve / reject | `POST /workflows/{id}/approve`, `/reject` | Operator identity comes from Core config (D9), not the request |
| Execute | `POST /workflows/{id}/execute` | Synchronous (D1). The request returns after work finishes |
| Cancel | `POST /executions/{id}/cancel` | Reserved until Stage 8. Capability stays false |

Rules for when actions are enabled (to be confirmed in a later spec revision, OD-DB-10):
- The Core remains the only authority. The Dashboard sends the request and renders the response. It does not predict the outcome.
- No optimistic UI update. After a successful call, refresh the affected data.
- Handle `409 INVALID_STATE_TRANSITION` and `422` as normal results with the error envelope shown.
- Confirm approve and execute with an explicit user step, preserving the approval gate (hybrid orchestration).
- Long synchronous `execute` shows an in-progress state and is not retried automatically.

Adding an action later needs: an `ActionPort` implementation, a capability flag, and a filled `ActionSlot`. Routes, view layouts, plan model, and graph modules do not change. The seam test (ACT-001.4) proves it.

## 12. Security and safety
- Untrusted strings render as text. No raw-HTML API is used (NFR-DB-006.2).
- No credentials stored. Browser storage holds view preferences only.
- Requests go only to the configured Core host.
- Registries display only what the API returns, which excludes secrets (API Contract §6).

## 13. Mock-data boundaries

| Rule | Mechanism | Requirement |
|---|---|---|
| One location | `data/mock-fixtures/` | MOK-001.3 |
| Only mock adapter imports it | Static check | MOK-001.3 |
| Every record marked | `provenance: "mock"`; plan values `fictional: true` | MOK-001.1 |
| Fictional names | e.g. "Sample Operation A". No real project names | MOK-001.2 |
| Visible in UI | `SourceBanner` "MOCK DATA" | NAV-002.2 |
| Same contract | Both adapters pass one `ReadPort` contract test | MOK-002.1 |
| No silent fallback | Missing runtime capability is not filled from mock | MOK-002.3 |
| No real status | Runtime plan data is empty until OD-DB-03 | MOK-002.3 |

Fixtures to prepare: registries; a task with executions; a workflow with a diamond dependency and a failed step (blocked, waiting); a plan hierarchy covering each status, verification, and estimate-basis case with overlap and each warning type; a creative flow (idea → plot → scene → shot → production with one-to-many and a revision loop); a second non-creative graph document (CRG-001.5).

## 14. Dependencies

Proposed runtime dependencies are limited to the stack proposed in M0 (Next.js, TypeScript, Tailwind). Layout, rollup, schedule, and validators are in-repo code. A validation library, graph library, or Gantt library is not added by this design. Each needs a rationale entry here before use (NFR-DB-007.2) **[OD-DB-09, OD-DB-17]**.

Tooling rationale (development-only, added in T-01; no runtime impact):

| Tool | Rationale |
|---|---|
| npm | Package manager and script runner that ships with Node; no extra install, lockfile `package-lock.json`. |
| Vitest | Test runner with native TypeScript/ESM support and a single config shared with the Vite React plugin. Runs offline (NFR-DB-002). |
| jsdom | Browser DOM for component tests without a real browser or network. |
| Testing Library (`react`, `jest-dom`, `user-event`) | Queries by role and text, which exercises the accessibility and text-alternative requirements (NFR-DB-005, NFR-DB-006). |
| ESLint (`eslint-config-next`) | Lint rules for Next.js and React hooks; the Next-maintained config avoids hand-written rules. |
| TypeScript, `@types/node`, `@types/react`, `@types/react-dom` | Strict typing (NFR-DB-007.1). Type packages only; no runtime code. |
| Tailwind CSS, `postcss`, `@tailwindcss/postcss` | The approved styling stack (C-DB-01). Build-time only. Fonts and assets stay bundled (NFR-DB-006.1). |
| `@vitejs/plugin-react` | Lets Vitest transform JSX for component tests. Dev-only. |
| Runtime: `next`, `react`, `react-dom` | The only runtime dependencies. Approved stack (C-DB-01, OD-DB-09). No graph, Gantt, or validation library (OD-DB-17). |

## 15. Testing strategy

| Level | Target | Requirements |
|---|---|---|
| Unit (pure) | plan validation, rollup, schedule math, warnings, layering, graph validation, `classifyStep` | PLN-001, PRG-001–003, TLN-001–003, EXG-001–004, NFR-DB-003 |
| Contract | One suite for mock and HTTP adapters (HTTP against recorded API Contract samples) | MOK-002, INT-001, INT-002 |
| Component | Views in all states, inspectors, text alternatives, markup-as-text | NAV-003, REG-001, TSK-001–003, EXG-003, CRG-002, NFR-DB-005, NFR-DB-006 |
| Static | No Core import, no mutating method, no fixture import outside mock adapter, no fixture id literals, no cross-import between graph modules | NFR-DB-001, INT-001.3, MOK-001.3, EXG-001.1, CRG-001.1 |
| Seam | Stub `ActionPort` enables one action with no other change | ACT-001 |
| Genericity | Second graph document renders unchanged | CRG-001.5 |
| Measurement | Render and select time for 50 and 500 nodes | NFR-DB-004 |

All run without the Core, network, or credentials (NFR-DB-002). Test names include requirement IDs (NFR-DB-008.1).

## 16. Requirement → design traceability

| Requirement group | Design section |
|---|---|
| FR-DB-NAV-001–003 | §1, §3.1, §3.3 |
| FR-DB-REG-001 | §3.2, §3.3, §7.1 |
| FR-DB-TSK-001–003 | §3.2, §4.2, §7 |
| FR-DB-PLN-001–002 | §4.3 |
| FR-DB-PRG-001–003 | §4.3, §8 |
| FR-DB-TLN-001–003 | §4.3, §9 |
| FR-DB-EXG-001–004 | §4.4, §10.1–10.4 |
| FR-DB-CRG-001–003 | §4.4, §10.1, §10.3, §10.5 |
| FR-DB-MOK-001–002 | §13 |
| FR-DB-INT-001–004 | §1, §5, §6, §7 |
| FR-DB-ACT-001 | §6, §11 |
| NFR-DB-001–008 | §1, §12, §14, §15, §17 |
| C-DB-01 (stack) | §2, §14 |
| C-DB-02 (no M0 or API change) | §1, §7.4, §17 |
| C-DB-03 (nothing invented) | §4.3, §8, §9.2 |
| C-DB-04 (mock labelled, replaceable) | §6, §13 |

## 17. Consistency with M0

| M0 constraint | How M1 satisfies it |
|---|---|
| Five Core modules only | §1: separate app, plan model outside the Core, no module added |
| HTTP API only | §1, §7; static check |
| Dashboard owns no business logic | §1 rules; derivations display-only; GET only |
| Core before Dashboard (Stage 9) | Gate in T-00 **[OD-DB-02]** |
| Hybrid orchestration with approval | Approval records shown, not performed. Future actions preserve the confirm step (§11) |
| D1 synchronous, polling first | Polling; execute action noted as blocking (§11) |
| D3 workflow owns approval | Approval shown on workflow only |
| D4 no plan editing, new plan = new `plan_version` | Versions read-only; no plan-editing action |
| D5, D7 allowlist, file registry, skill version on execution | Shown in Agents, Tools, execution detail |
| D9 localhost, no auth | No credentials; configured host only; operator ID not sent |
| Mock without credentials | NFR-DB-002 |
| Lifecycle states unchanged | Core statuses shown as received; `blocked`/`waiting` labelled display states |
| No dependency without rationale | §14 |
| No new infrastructure | None added |
| API Contract unchanged | Gaps recorded (requirements §9); future actions use existing routes |
| Update docs when contracts change | No contract changed by M1 |

## 18. Open decisions applied

Classes and defaults are in `requirements.md` §8. Defaults used here and not approved: plan file as the plan source (OD-DB-03), custom rendering (OD-DB-17), `apps/dashboard` location (OD-DB-08), count-based rollup (OD-DB-11), display-derived blocked (OD-DB-12), "not connected" default (OD-DB-14), read-only M1 (OD-DB-10), `working_day` unit for proposed estimates (OD-DB-15).
