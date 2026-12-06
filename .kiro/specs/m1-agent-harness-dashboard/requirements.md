# M1 — Agent Harness Dashboard: Requirements

**Status:** Revision 2, draft for approval. No implementation has started.
**Baseline (M0):** `docs/` pack: `00-PRODUCT-CHARTER`, `01-SYSTEM-REQUIREMENTS`, `02-SOFTWARE-DESIGN-DESCRIPTION`, `03-IMPLEMENTATION-PLAN`, `domain/DOMAIN-MODEL`, `api/API-CONTRACT`, `adr/ADR-0001`, `.kiro/steering/*`, `AGENTS.md`. No `.kiro/specs/` M0 spec exists, so this pack is the M0 baseline (OD-DB-01).
**Companion files:** `design.md`, `tasks.md`.
**Revision 2 changes:** requirements consolidated (44 FR to 29, 12 NFR to 8, 180 acceptance criteria to fewer); planning data model and plan/actual separation added; future-action seam added; creative and execution graphs made explicitly distinct; open decisions reclassified. Old-to-new ID map is in §11.

## 1. Purpose

Define a local Dashboard that gives the single local operator a control-plane view of Agent Harness: registries, tasks, workflows, progress, schedule, and two separate graph views. The Dashboard reads from the Core through the HTTP API only. It owns no business logic.

## 2. Position in the architecture (inherited, not changed)

- The five Core modules stay as approved: Agent & Skill Runtime, Task & Execution Engine, Orchestration Engine, Context & Memory Engine, Tool Integration Layer.
- The Dashboard is not a sixth Core module and does not replace or reimplement any of them (Product Steering, ADR-0001, SDD §8).
- The Dashboard communicates through the HTTP API only (Architecture Steering).
- Approved M0 decisions D1 to D5, D7, D9 are unchanged. The Core API Contract is not modified by this spec.
- The planning data (operations, phases, milestones, schedules) is a Dashboard-side read model. It is not a Core entity and adds no Core module (FR-DB-PLN-001).

## 3. Glossary

| Term | Meaning |
|---|---|
| Core Task | The domain entity `Task` from the Domain Model. |
| Plan Task | A leaf item of the planning hierarchy. Not a Core Task unless linked through `evidence_refs`. |
| Operation, Phase, Milestone | Planning hierarchy levels above Plan Task. Not Domain Model entities. |
| Proposed estimate | An effort or duration value offered for review, not yet approved. Labelled `proposed`. |
| Actual | A time or status observed from a Core execution, or recorded with evidence. Never a planned value. |
| Estimated progress | A percentage declared by a data source. The Dashboard never computes it. |
| Verified progress | Progress backed by an evidence reference. |
| Provenance | Per-record label: `runtime` or `mock`. |
| GraphDocument | The structured node/edge input used by graph views. |
| Blocked / waiting | Display classifications derived from upstream step statuses. Not lifecycle states. |
| ReadPort / ActionPort | The two data-source interfaces. Reads and Core-mutating calls are separate. |

## 4. Scope

### 4.1 In scope
- Six views: Overview, Agents, Skills, Tasks, Workflows, Tools.
- Planning data model, progress tracking, estimated duration, and a Gantt-style timeline.
- Execution Dependency Graph (view 1) and Creative Flow Graph (view 2), as separate views.
- A runtime HTTP adapter and a labelled mock adapter behind one interface.
- A reserved seam for future operational actions (FR-DB-ACT-001).

### 4.2 Out of scope
- Any new or changed Core module, domain rule, lifecycle state, or API Contract content.
- Operational actions in M1: create task, create plan, approve, reject, execute, cancel.
- Editing plans (ADR-0001 D4), authentication (D9), multi-user, remote deployment.
- Media or video generation, marketplace, advanced memory.
- Streaming. Refresh is polling (API Contract §9).
- Application code in this spec.

### 4.3 Why M1 is read-only
The API Contract does expose mutating routes (`POST /tasks`, `POST /tasks/{id}/plans`, `approve`, `reject`, `execute`), so the contract does not force read-only. M1 is read-only by scope choice: every capability requested for M1 is observational, execution is synchronous (D1) so a Dashboard-triggered execute would block a request, and the cancel route is reserved until Stage 8. Actions are deferred, not excluded, and FR-DB-ACT-001 keeps the structure ready (OD-DB-10).

## 5. Constraints

- **C-DB-01** Reuse the proposed stack: Next.js, TypeScript, Tailwind CSS, separate application (ADR-0001, Foundation §9). Confirmation is OD-DB-09.
- **C-DB-02** Do not modify M0 documents or Core API contracts. Gaps are recorded (§9), not patched.
- **C-DB-03** Do not invent progress, durations, dates, or architectural decisions. Proposed estimates are allowed only when labelled `proposed` and kept apart from actuals (FR-DB-PLN-002).
- **C-DB-04** Mock data is labelled, isolated, and replaceable (FR-DB-MOK-001, 002).

## 6. Functional requirements

Acceptance criteria use IDs `<requirement>.<n>`. Each is testable by automated test or a stated check.

### 6.1 Shell and navigation (NAV)

**FR-DB-NAV-001 Six views.** The Dashboard provides Overview, Agents, Skills, Tasks, Workflows, and Tools views through persistent navigation.
- .1 Each view has its own route and navigation entry, and the current view is indicated.
- .2 Each route renders on direct load.

**FR-DB-NAV-002 Data-source indicator.** Every view shows the active data source and the provenance of displayed records.
- .1 A persistent indicator reads `Runtime` or `Mock`.
- .2 A "MOCK DATA" label is visible in any view that displays a record with provenance `mock`.

**FR-DB-NAV-003 View states.** Every view handles loading, empty, error, and unavailable states.
- .1 Loading is distinct from empty. Empty names what is missing.
- .2 An API error shows `code`, `message`, and `correlation_id` (API Contract §8). No stack trace or raw response body is shown.
- .3 A failure in one view leaves other views working.
- .4 A view whose capability flag is false states "not available from the current source" and names the gap ID (§9).

### 6.2 Registries (REG)

**FR-DB-REG-001 Registry views.** Agents, Skills, and Tools are listed with detail panels from `GET /agents`, `GET /skills`, `GET /tools`.
- .1 Each list shows id, name, status (and version for skills).
- .2 Detail shows description and every field the API returns: agent capabilities and `allowed_tool_ids` (empty shown as "no tools allowed"), skill and tool input and output schemas.
- .3 `configuration_ref` and `permission_policy_ref` are shown as opaque text. No secret is displayed.
- .4 Cross-references (agents supporting a skill, agents allowing a tool) are derived from loaded data only, and show "unavailable" when that data is missing.

### 6.3 Tasks, workflows, overview (TSK)

**FR-DB-TSK-001 Tasks view.** Shows a Core Task and its executions.
- .1 Task detail: id, objective, status, `created_at`, active workflow reference when present.
- .2 Executions: id, agent, status, `attempt`, `started_at`, `completed_at`, error code.
- .3 A task list appears only when the source provides one, otherwise "not available" with G-01.

**FR-DB-TSK-002 Workflows view.** Shows a workflow, its plan versions, and its steps, read-only.
- .1 Status, `plan_version`, and approval and rejection records when present.
- .2 Steps by `sequence` with status, agent, skill ids, `depends_on`.
- .3 All plan versions of a task are listed and selectable. Rejected versions stay viewable.

**FR-DB-TSK-003 Overview.** Summarizes system and plan state.
- .1 Core reachability from `GET /health`. If unreachable, "Core not reachable" is shown and no mock data is substituted (OD-DB-14).
- .2 Counts of agents, skills, tools. Counts of tasks and workflows by status when listing exists, otherwise "not available".
- .3 Planning summary: estimated and verified progress side by side, and the next milestone, when plan data exists.

### 6.4 Planning data (PLN)

**FR-DB-PLN-001 Planning data model.** Operations, phases, milestones, plan tasks, dependencies, schedules, and estimates are structured data, outside the Core.
- .1 A `PlanDocument` holds items (`operation`, `phase`, `milestone`, `task`), dependencies, and a schedule anchor. No item is hardcoded in view code.
- .2 The model references Core entities only through `evidence_refs`. It adds no Core entity, module, endpoint, or table.
- .3 The document is validated at load. An unresolved `parent_id` or dependency id, or a dependency cycle, is listed as a data problem and not dropped.

**FR-DB-PLN-002 Plan and actual are separate.** Proposed values and actual values are different fields and are displayed differently.
- .1 Estimates, planned schedule, and dependencies are plan fields. Actual times, verification, and evidence are progress fields (design §4.3).
- .2 Every estimate shows its basis: `proposed`, `approved`, or `rolled_up`. A `proposed` estimate is never shown as approved or actual.
- .3 The Dashboard supplies no default estimate, date, or status. Absent values show "no estimate" or "unknown".
- .4 Actual times come only from linked Core executions or a progress record with evidence, never from planned values.

### 6.5 Progress tracking (PRG)

**FR-DB-PRG-001 Checklist with requirement references.** Each Plan Task is a checklist item with traceable requirement references.
- .1 The checklist shows `requirement_refs` for each item.
- .2 An empty list is flagged "untraced". A reference not matching the requirement ID patterns (`FR-*`, `NFR-*`, `AS-*`, `C-*`) is flagged "invalid reference".

**FR-DB-PRG-002 Estimated versus verified.** Estimated and verified progress are separate measures and are never merged.
- .1 Estimated is the declared `estimated_percent`, or "unknown". It is not derived from elapsed time or status.
- .2 A Plan Task is verified only when `verification.state` is `verified` and `evidence_refs` has at least one entry. Declared `verified` with no evidence shows "unverified (no evidence)".
- .3 A parent's verified progress is verified leaf Plan Tasks over non-cancelled leaf Plan Tasks (count-based, OD-DB-11). A parent with no leaves shows "no work items".
- .4 The two values appear side by side with distinct labels at every level. No combined percentage appears anywhere.
- .5 Rollup is a pure function: the same input gives the same output.

**FR-DB-PRG-003 Evidence and milestones.**
- .1 On the runtime source, an `execution` evidence reference is resolved through `GET /executions/{id}`. A status other than `completed`, or a `404`, shows "evidence not confirmed". On mock, it shows "mock evidence".
- .2 A milestone lists its `gates` and is shown as reached only when `gates` is non-empty and all gates are verified. Empty gates show "no gates defined".

### 6.6 Timeline and duration (TLN)

**FR-DB-TLN-001 Gantt-style timeline.** Plan items are drawn on a time axis.
- .1 A bar spans planned start to planned end. Items lacking either appear in an "unscheduled" list.
- .2 Milestones are markers. A "today" marker is shown when the schedule uses calendar dates.
- .3 Dependencies are connectors from predecessor to successor. Overlapping items occupy separate rows or lanes. Selecting an item highlights its predecessors and successors.
- .4 Items group by operation and phase, groups collapse, and at least two zoom levels exist.

**FR-DB-TLN-002 Estimated versus actual.**
- .1 A phase or operation without a declared estimate shows a rolled-up planned span, `max(planned_end) − min(planned_start)` over dated children, labelled "partial" if any child lacks dates.
- .2 Actual start and end are drawn as a second bar, distinct from the planned bar. Absent actuals draw nothing.
- .3 Variance (actual minus estimated duration) is shown only for finished items with both values. An in-progress item shows elapsed time, labelled "in progress", with no variance.
- .4 For items linked to Core executions, actuals are `started_at` and `completed_at`.
- .5 Timestamps parse as UTC ISO 8601. A schedule anchored to relative offsets is shown as "Day n" and is not converted to calendar dates. Durations in different units are not compared and are flagged.

**FR-DB-TLN-003 Schedule consistency warnings.** Inconsistent schedule data is reported, not corrected.
- .1 Warn on end before start, child outside parent, successor starting before its predecessor ends, and dependency cycles, listing the item ids.
- .2 Warnings do not alter the data.

### 6.7 Execution Dependency Graph (EXG)

**FR-DB-EXG-001 Execution graph from structured data.** A view (View 1) built from the steps of one workflow.
- .1 One node per workflow step and one edge per `depends_on` entry, directed from dependency to dependent, as a `GraphDocument`. No relationship is hardcoded in view code (static check).
- .2 The user selects the workflow and, when several exist, the `plan_version`.
- .3 Node attributes include name, status, agent id, skill ids.

**FR-DB-EXG-002 Order, relationships, blocked tasks.**
- .1 Nodes are placed in layers by longest path from a root, so every edge points to a later layer. Order within a layer is `sequence`, then `id`.
- .2 Selecting a node highlights all transitive upstream and downstream nodes in distinct styles.
- .3 A `pending` step with a direct dependency `failed`, `skipped`, or `cancelled` is **blocked**. A `pending` step with a non-terminal dependency and none of those is **waiting**. The reason (dependency ids and statuses) is shown on selection.
- .4 Blocked and waiting are display states, never sent to the Core, and never conveyed by color alone.

**FR-DB-EXG-003 Node inspection.** Selecting a node shows task details.
- .1 Step id, name, objective, status, sequence, agent id, skill ids.
- .2 Upstream and downstream lists, each selectable.
- .3 The step's executions: id, status, `attempt`, `started_at`, `completed_at`, error code and message, and loaded skills with versions. When unavailable, the panel says so.
- .4 Selection is operable and clearable by keyboard.

**FR-DB-EXG-004 Graph validation.** Invalid graph data gives an error state.
- .1 A duplicate node id, an edge to an unknown node, or a cycle in a graph with `acyclic: true` is reported with the ids involved.
- .2 No partial graph is drawn.

### 6.8 Creative Flow Graph (CRG)

**FR-DB-CRG-001 Creative flow view on structured data.** A view (View 2), separate from the Execution Dependency Graph.
- .1 It has its own route and its own feature module. The two graph modules do not import each other, and neither graph is derived from the other. They share only the `graph-core` primitives (schema, validation, layout, renderer).
- .2 `kind`, `node_type`, and edge `relation` are free strings. No code lists valid creative types.
- .3 The document may give an ordered `stage_order` for layout. A node type not listed is placed by topological layer.
- .4 A mock document expresses idea → plot → scene → shot → production in data only, with one-to-many and many-to-one edges, and is labelled mock.
- .5 A second document with different node types and relations renders and can be inspected with no code change.

**FR-DB-CRG-002 Inspection.** Selecting a node shows what the document holds.
- .1 id, label, `node_type`, `attributes` as escaped text, provenance.
- .2 Incoming and outgoing edges with `relation` and neighbor, each selectable.
- .3 `artifact_refs` as opaque ids. They resolve only when the source reports `artifactRead`, otherwise they show "unresolved".

**FR-DB-CRG-003 Cycles by document.**
- .1 `constraints.acyclic` is declared per document.
- .2 When false, cycles are drawn with back edges styled distinctly and no error. When true, FR-DB-EXG-004 applies.

### 6.9 Mock data (MOK)

**FR-DB-MOK-001 Labelled and isolated.**
- .1 Every mock record has `provenance: "mock"`. Mock plan values are flagged `fictional`.
- .2 Fixture names are fictional. None reuses a real operation, phase, or task name of this project.
- .3 All fixtures are in one directory imported only by the mock adapter (static check).

**FR-DB-MOK-002 Replaceable.**
- .1 Mock and runtime adapters implement the same `ReadPort` and pass one contract test.
- .2 Switching adapter by configuration changes no view code.
- .3 The runtime plan source is empty until a source is approved (OD-DB-03). The view shows "no plan data". Missing runtime capability is never filled from mock.

### 6.10 Runtime integration (INT)

**FR-DB-INT-001 HTTP only, GET only in M1.**
- .1 The runtime adapter calls only: `GET /health`, `/agents`, `/skills`, `/tools`, `/tasks/{task_id}`, `/tasks/{task_id}/executions`, `/workflows/{workflow_id}`, `/executions/{execution_id}`.
- .2 Base URL and host are configuration. No request goes to another host.
- .3 A test asserts that no `POST`, `PUT`, `PATCH`, or `DELETE` is issued.

**FR-DB-INT-002 Input validation.** Data from the API is validated at the adapter boundary.
- .1 A shape violation yields a typed adapter error naming the endpoint and field.
- .2 Unknown extra fields are ignored. Missing optional fields show "unavailable".

**FR-DB-INT-003 Refresh.**
- .1 A refresh control re-requests the current view's data. The last successful refresh time is shown.
- .2 The polling interval is configurable, zero disables polling, and no SSE or WebSocket is used.

**FR-DB-INT-004 Capability reporting.** The data source reports what it can provide.
- .1 Flags: `listTasks`, `listWorkflows`, `queryEvents`, `planData`, `creativeGraph`, `artifactRead`.
- .2 A false flag drives the unavailable state (FR-DB-NAV-003.4).

### 6.11 Future actions (ACT)

**FR-DB-ACT-001 Action seam.** Operational actions can be added later without restructuring the Dashboard.
- .1 Every Core-mutating call goes through one `ActionPort`, separate from `ReadPort`.
- .2 M1 has no `ActionPort` implementation. All action capabilities are false and no action control is rendered.
- .3 Views place actions through `ActionSlot` components that render nothing when the capability is false.
- .4 A seam test with a stub `ActionPort` enabling one action shows the control, and no route, view layout, or data model changes.

## 7. Non-functional requirements

**NFR-DB-001 Boundary and Core independence.** The Dashboard depends on the Core through HTTP only and holds no business logic.
- .1 A static check finds no import of Core Python modules, no direct database access, and no Dashboard code under `src/agent_harness/`.
- .2 No lifecycle transition, approval, or permission decision is computed in the Dashboard. Derived display values (rollups, layers, blocked) are pure and read-only.
- .3 The M1 change set modifies no Core file, and the Core test suite does not reference the Dashboard (AS-06).

**NFR-DB-002 Testability.** All Dashboard tests run on the mock adapter without the Core, network, or credentials.

**NFR-DB-003 Determinism.** Rollups, layers, lane assignment, and blocked classification give identical output for identical input. Ties break by `sequence`, then `id`.

**NFR-DB-004 Performance.** Performance is measured before it is optimized (NFR-PERF-001).
- .1 Render and node-selection time are reported for fixture graphs of 50 and 500 nodes. No threshold applies until OD-DB-13.

**NFR-DB-005 Accessibility.**
- .1 Every selectable node, bar, and row is operable by keyboard.
- .2 Status is conveyed by text or icon as well as color.
- .3 Each graph and the timeline has a text alternative (node list with relations, or a table of bars).

**NFR-DB-006 Local-first and output safety.**
- .1 No runtime request goes outside the configured Core host. No CDN, analytics, or telemetry. Fonts and assets are bundled.
- .2 Task objectives, error messages, node attributes, and payload values render as text, never as HTML. A markup test covers each.
- .3 No secret or credential is stored or displayed.

**NFR-DB-007 Type safety and dependencies.**
- .1 TypeScript strict mode. API DTOs, plan documents, and `GraphDocument` have declared types and runtime validators.
- .2 Each runtime dependency has a rationale in `design.md` before use.

**NFR-DB-008 Traceability and M0 consistency.**
- .1 Every task lists requirement IDs. Every requirement ID is referenced by at least one task and one design section. Test names include the requirement ID.
- .2 `design.md` maps each M0 constraint to the M1 element that satisfies it. Differences are listed as open decisions.

## 8. Open decisions (reclassified)

No decision here is assumed approved. "Recommended default" is a proposal for the owner. Class A blocks the start of implementation. Class B blocks a named task only. Class C can stay deferred, because a stated behavior covers it.

### Class A — blocks M1 implementation start (resolve in T-00)

| ID | Decision | Recommended default |
|---|---|---|
| OD-DB-01 | No `.kiro/specs/` M0 spec. Confirm the `docs/` pack as the M0 baseline. | Confirm. |
| OD-DB-02 | May M1 build against the mock adapter before Core Stage 7 (Stage 9 says Dashboard follows stable Core contracts)? | Yes for mock-only work. The runtime adapter is verified against a live Core only after Stage 7. |
| OD-DB-08 | Repository placement: `apps/dashboard` here (Foundation §10) or a separate repository (Foundation §18). | `apps/dashboard` in this repository. |
| OD-DB-09 | Stack confirmation: Next.js, TypeScript, Tailwind, package manager, Node pin, test tooling. | Proposed stack. Package manager, Node pin, and test tool still to choose, together with D10. |

### Class B — blocks a named task

| ID | Decision | Blocks | Recommended default |
|---|---|---|---|
| OD-DB-03 | Source of truth and estimate authority for planning data (operations, phases, milestones, schedule, estimates). Merges former OD-DB-04. The Domain Model has none of these. | T-15 (plan source), real plan data in T-16, T-19 | A structured plan file kept in this repository and read by the Dashboard, outside the Core. Estimates stay `proposed` until the owner approves them. A Core-side store would need its own ADR. |
| OD-DB-17 | Rendering approach for Gantt and graphs: custom SVG/DOM or a library. Split from former OD-DB-09. | T-19, T-21 | Custom, no dependency. A library needs a rationale entry in `design.md` §13. |

### Class C — safe to defer

| ID | Decision | Behavior until decided |
|---|---|---|
| OD-DB-05 | What counts as verification evidence. | Display rule in FR-DB-PRG-002 and 003 applies: source-declared plus evidence reference. |
| OD-DB-06 | Core API gaps G-01 to G-06 (§9). | Capability flags false, "not available" states. Core owner decides under an ADR. |
| OD-DB-07 | Owner and source of creative flow data. | Creative graph runs on mock data only. |
| OD-DB-10 | Operational actions (approve, reject, execute, create, cancel). | Read-only M1. Seam in FR-DB-ACT-001. Actions need a spec revision. |
| OD-DB-11 | Rollup weighting. | Count-based. |
| OD-DB-12 | Whether the Core, not the Dashboard, supplies "blocked" and "waiting". | Display derivation. |
| OD-DB-13 | Performance thresholds. | Measure only (NFR-DB-004). |
| OD-DB-14 | Default data source when the Core is unreachable. | "Not connected", no silent mock. |
| OD-DB-15 | Duration unit and calendar (calendar days or working days). | Each estimate declares its unit. Proposed estimates use `working_day`. |
| OD-DB-16 | Pagination and filtering conventions (API Contract §9). | No list endpoints are used in M1. |

Counts: 16 open decisions (4 Class A, 2 Class B, 10 Class C). OD-DB-04 is merged into OD-DB-03. OD-DB-17 is new, split from OD-DB-09.

## 9. Core API gaps (observed, not fixed)

| Gap | Need | Current state |
|---|---|---|
| G-01 | List tasks | Only `POST /tasks` and `GET /tasks/{task_id}`. |
| G-02 | List workflows, and workflows of a task | Only `GET /workflows/{workflow_id}`. |
| G-03 | Query events | No events endpoint. |
| G-04 | Step-level timestamps | Workflow Step has none. Executions have `started_at`, `completed_at`. |
| G-05 | Planning data (estimates, schedule, milestones) | Not in the Domain Model. Not needed in the Core if OD-DB-03 keeps plan data Dashboard-side. |
| G-06 | Creative flow structure, artifact metadata read | No creative entities. No artifact read endpoint. |

## 10. Traceability to M0

| M1 element | M0 source |
|---|---|
| HTTP only, no Core logic in Dashboard | Architecture Steering; ADR-0001 Decision 2; SDD §8 |
| Not a sixth module | Product Steering; ADR-0001 Decision 3 |
| Registries | API Contract §6; FR-API-005 |
| Task and workflow views | FR-API-002, FR-API-003; API Contract §3–5 |
| Execution detail, skill versions | FR-TE-004; Domain Model Execution Skill; AS-03 |
| Trace views | NFR-OBS-001 |
| Dashboard P2, separate milestone | System Requirements §6 |
| Core independent of Dashboard | AS-06; NFR-DB-001.3 |
| Mock without credentials | Architecture Steering; NFR-TEST-001 |
| Error envelope, correlation id | API Contract §8; FR-OPS-002 |
| Localhost, no auth | ADR-0001 D9 |
| Synchronous execution, polling | ADR-0001 D1; API Contract §9 |
| Approval stays with Workflow, plan versions read-only | ADR-0001 D3, D4 |
| Future actions through existing routes only | API Contract §3–5; reserved cancel route (Stage 8) |

## 11. Revision 2 ID map

Counts are in §12.

| Old IDs | New ID |
|---|---|
| NAV-001, NAV-002, NAV-003 | NAV-001, NAV-002, NAV-003 (NAV-003 absorbs INT-005 display and NFR-DB-011) |
| NAV-004 | NFR-DB-001.2 |
| REG-001, 002, 003 | REG-001 |
| TSK-001, 002, 003 | TSK-001, 002, 003 |
| PRG-001 | PLN-001 |
| PRG-002 | PRG-001 |
| PRG-003, PRG-004 | PRG-002 |
| PRG-005, PRG-006 | PRG-003 |
| TLN-001 (estimates) | PLN-002, TLN-002 |
| TLN-002, TLN-003 | TLN-001 |
| TLN-004, TLN-006 | TLN-002 |
| TLN-005 | TLN-003 |
| EXG-001, EXG-002 | EXG-001 |
| EXG-003, EXG-004 | EXG-002 |
| EXG-005 | EXG-003 |
| EXG-006 | EXG-004 |
| CRG-001, 002, 003, 006 | CRG-001 |
| CRG-004 | CRG-002 |
| CRG-005 | CRG-003 |
| MOK-001, MOK-002 | MOK-001 |
| MOK-003, MOK-004 | MOK-002 |
| INT-001, INT-004 | INT-001 |
| INT-002 | INT-002 |
| INT-003 | INT-003 |
| INT-005 | INT-004 |
| INT-006 | NFR-DB-001.3 |
| (new) | PLN-002, ACT-001 |
| NFR-DB-001, 012 (part) | NFR-DB-001 |
| NFR-DB-002 to 005 | NFR-DB-002 to 005 |
| NFR-DB-006, 007 | NFR-DB-006 |
| NFR-DB-008, 010 | NFR-DB-007 |
| NFR-DB-009, 012 | NFR-DB-008 |
| NFR-DB-011 | NAV-003.2 |

No capability or architectural constraint was removed. Removed items were duplicates (adapter and capability restated in several places) or sub-criteria that restated their parent.

## 12. Counts (Revision 2)

| Item | Revision 1 | Revision 2 |
|---|---|---|
| Functional requirements | 44 | 29 |
| Non-functional requirements | 12 | 8 |
| Constraints | 4 | 4 |
| Acceptance criteria | 180 | 106 (104 numbered sub-criteria plus NFR-DB-002 and NFR-DB-003, which are single statements) |
| Open decisions | 16 | 16 (4 Class A, 2 Class B, 10 Class C) |
| Tasks | 33 | 30 |
