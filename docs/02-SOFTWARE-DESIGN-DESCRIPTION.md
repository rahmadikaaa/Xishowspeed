# 02 — Software Design Description (SDD)

**Version:** 0.3  
**Status:** Design baseline. Decisions D1–D5, D7, and D9 applied (see ADR-0001).  
**Architecture style:** Modular monolith, ports-and-adapters boundaries  
**Deployment:** Local-first

## 1. Introduction

This SDD describes the software architecture and initial component design for Agent Harness Core. It translates the Product Charter and System Requirements into implementable modules, interfaces, data flows, and constraints.

### 1.1 Decision status

| Status | Meaning | Items |
|---|---|---|
| **Confirmed** | Agreed in Product Charter, steering, and ADR-0001 baseline | Modular monolith; exactly five Core modules; local-first; Core independent of Dashboard; hybrid orchestration (plan, approval, then execution); provider-neutral interfaces with mock implementations. Also D1–D5, D7, D9, recorded in ADR-0001. |
| **Proposed** | Technology default, not yet confirmed | Python 3.12+, FastAPI, Pydantic, SQLAlchemy, SQLite, Alembic, pytest. Marked "(proposed)". |
| **Recommended** | Design suggestion made in this review. Adopt only after confirmation. | Marked "Recommended" in the text |
| **Open** | Needs an owner decision | D6, D8, D10 (section 11) |

## 2. Design objectives

1. Keep Core executable without a Dashboard.
2. Keep domain rules independent of infrastructure and providers.
3. Make agent, skill, task, execution, workflow, context, artifact, and tool contracts explicit.
4. Enforce hybrid orchestration and approval before execution.
5. Enable mock implementations for deterministic testing.
6. Provide traceability across task, workflow, execution, tool invocation, and artifact.

## 3. Architecture overview

The first implementation is a **modular monolith**. Modules are logical boundaries within one deployable application; they are not separate microservices.

```mermaid
flowchart TB
    CLIENT[HTTP Client / Future Dashboard]
    API[API Layer]
    APP[Application Services]
    ORCH[Orchestration Engine]
    TASK[Task & Execution Engine]
    AGENT[Agent & Skill Runtime]
    CTX[Context & Memory Engine]
    TOOL[Tool Integration Layer]
    PORTS[Ports / Interfaces]
    ADAPTERS[Infrastructure Adapters]
    DB[(SQLite - proposed)]
    FS[(Local Artifact Store - proposed)]
    LOG[Logging / Events]

    CLIENT --> API --> APP
    APP --> ORCH
    ORCH --> TASK
    ORCH --> AGENT
    ORCH --> CTX
    AGENT --> CTX
    AGENT --> TOOL
    TASK --> CTX
    APP --> PORTS
    ORCH --> PORTS
    AGENT --> PORTS
    CTX --> PORTS
    TOOL --> PORTS
    PORTS --> ADAPTERS
    ADAPTERS --> DB
    ADAPTERS --> FS
    ADAPTERS --> LOG
```

### 3.1 Layers

- **Presentation/API:** HTTP routes, request/response schemas, dependency wiring.
- **Application:** use cases and coordination of domain operations.
- **Domain:** entities, value objects, policies, and lifecycle rules.
- **Infrastructure:** database, filesystem, model provider, external tools, event/log adapters.

Dependency rule: outer layers may depend on inner layers; domain logic must not depend on FastAPI, SQLAlchemy, a specific LLM SDK, or Dashboard code.

Ports (interfaces) are defined by the layer that needs them (domain or application) and implemented in infrastructure. Define a port only when a second implementation exists or is planned (for example a mock or a provider adapter). Do not create empty abstractions.

### 3.2 Module dependency rules

| Module | May depend on |
|---|---|
| Orchestration Engine | Task & Execution, Agent & Skill Runtime, Context & Memory |
| Agent & Skill Runtime | Context & Memory, Tool Integration |
| Task & Execution Engine | Context & Memory (result and artifact references) |
| Context & Memory Engine | none |
| Tool Integration Layer | none |

- Dependencies are acyclic. A new arrow requires a design change here.
- Orchestration is the only module that coordinates other modules.
- A module calls another only through that module's application interface. It never imports another module's persistence models or infrastructure adapters (NFR-MOD-001).
- Modules exchange IDs and DTOs, not ORM objects.

## 4. Component design

### 4.1 Agent & Skill Runtime

**Responsibilities**
- Register and retrieve agent and skill definitions.
- Resolve compatible skills for an agent.
- Construct an execution package containing agent configuration, selected skills, task input, and context references.
- Execute through an `AgentExecutor` interface.

**Key interfaces (conceptual)**
- `AgentRegistry.get(agent_id) -> AgentDefinition`
- `SkillRegistry.get(skill_id) -> SkillDefinition`
- `SkillLoader.load(skill_ids, context) -> LoadedSkills`
- `AgentExecutor.execute(request) -> AgentResult`

**Design constraints**
- Agent definitions describe behavior/capabilities; skills provide reusable instructions/procedures.
- One agent may load multiple skills.
- The initial implementation uses a deterministic mock executor.
- Provider-backed executors are adapters added later.
- Agent and skill definitions are files in the repository, loaded into a read-only registry at startup (D7).
- The ID and version of each skill loaded for an execution are recorded on that execution as `ExecutionSkill` rows (FR-TE-004, AS-03).

### 4.2 Task & Execution Engine

**Responsibilities**
- Create tasks and executions.
- Enforce state transitions through domain policies, never by assigning status fields directly.
- Track timestamps, assignment, attempts, results, and errors.
- Emit one lifecycle event per transition.
- Support cancellation requests and bounded retries (P1, later increment).

**Key interfaces**
- `TaskService.create(input) -> Task`
- `ExecutionService.create(task_id, assignment) -> Execution`
- `ExecutionService.start(execution_id)`
- `ExecutionService.complete(execution_id, result)`
- `ExecutionService.fail(execution_id, error)`

This module owns Task and Execution lifecycle only. It does not execute agents and does not know about workflow steps beyond the `workflow_step_id` reference.

### 4.3 Orchestration Engine

**Responsibilities**
- Convert objective to plan.
- Decompose into workflow steps.
- Resolve agent and skill assignments.
- Validate the plan.
- Persist plan in a reviewable state.
- Approve/reject plan.
- Dispatch approved steps through `ExecutionService` and `AgentExecutor`, and aggregate results.

**Hybrid flow**
1. `PlanBuilder` creates a draft plan.
2. `PlanValidator` validates the plan (rules below).
3. Plan is persisted as `awaiting_approval`.
4. User approves or rejects.
5. `WorkflowRunner` checks the workflow is `approved`, then dispatches eligible steps.
6. Step results and artifacts are made available to dependent steps (section 4.4).

**`PlanValidator` rules** (before `awaiting_approval`)
- Every step has an agent that exists, and all its skills exist and are compatible with that agent (domain invariants 4, 5).
- `depends_on` references only steps of the same workflow, and the graph has no cycle.
- Step `sequence` is unique within the workflow.

**Approval ownership (D3):** approval state lives on Workflow (`approved_at`, `approved_by`). The Task status is a coarse summary and has no approval states.

**Plan changes (D4):** a plan is never edited. Rejecting a plan returns the task to `pending`. A new plan creates a new Workflow with the next `plan_version`. Only one workflow per task may be `awaiting_approval`, `approved`, or `running`. Plan editing is deferred, not removed.

**Step failure policy (Recommended):** fail fast. When a step execution fails, the workflow becomes `failed` and steps not yet started become `skipped`. Step statuses are defined in the Domain Model.

**Execution mode (D1):** `WorkflowRunner` runs steps synchronously inside the request that calls execute. The execution state machine must not assume this, so a background worker can be added later.

**Initial implementation**
- Use a deterministic planner and one mock agent.
- Keep planner interface provider-neutral.
- Sequential execution is sufficient for the first vertical slice. Parallel scheduling is deferred.

### 4.4 Context & Memory Engine

**Responsibilities**
- Store and retrieve task-scoped context entries.
- Expose explicitly shared context to authorized steps.
- Record artifact metadata and references.
- Provide handoff between workflow steps.

**Initial implementation**
- Context entries stored in persistence.
- Artifact bytes stored in a local artifact directory (proposed).
- Database stores artifact metadata, ownership, content type, size, checksum, and storage reference.
- Advanced memory and semantic retrieval are deferred.

**Artifact handoff (Recommended):** when a step completes, the Orchestration Engine creates, for each dependent step, a `shared` context entry that references the produced artifact IDs. The dependent step's execution package carries only those references (domain invariant 10, AS-04).

**Artifact write order (Recommended):** write bytes, compute checksum, then insert metadata. A file without metadata is an orphan and is ignored. Metadata without a file is an error.

### 4.5 Tool Integration Layer

**Responsibilities**
- Register tool definitions.
- Validate tool input against declared schema.
- Check permissions.
- Invoke adapter.
- Normalize output/error and record invocation metadata.

**Invocation pipeline**
1. Resolve tool definition.
2. Validate caller and execution context.
3. Check permission policy (default deny).
4. Validate input schema.
5. Invoke adapter.
6. Normalize result or error.
7. Persist invocation trace.

A denied call never reaches the adapter and is still recorded with `PERMISSION_DENIED`. No agent may invoke an external tool by bypassing this pipeline. Permission is a per-agent allowlist of tool IDs (`allowed_tool_ids`), default deny, evaluated by a `PermissionPolicy` port (D5).

## 5. Cross-cutting design

### 5.1 Configuration
- Typed application settings.
- Environment variables for deployment-specific values.
- `.env.example` contains names/placeholders only.
- Secrets are never committed.

### 5.2 Persistence
Proposed initial choices:
- SQLAlchemy for persistence mapping.
- SQLite for local-first development.
- Alembic for schema migrations.
- Repository interfaces separate domain/application code from ORM details.

A state change and its lifecycle event are committed in the same transaction (Recommended). This is what makes "every transition creates an event" testable.

### 5.3 Events and observability
Record at minimum:
- task created;
- plan created, approved, or rejected;
- execution queued, started, completed, failed, or cancelled;
- tool invocation requested, allowed, denied, succeeded, or failed;
- artifact created or linked.

Event record: `event_id`, `type`, `timestamp`, `correlation_id`, `entity_type`, `entity_id`, `payload` (redacted). The `correlation_id` is created per API request and carried into the work it starts. Tracing task to artifact (NFR-OBS-001) follows entity references, not the correlation ID alone. The Event entity is defined in the Domain Model.

### 5.4 Error model
Errors are categorized. API errors use one response shape, must not leak secrets or stack traces, and map to HTTP as defined in API Contract section 7:

| Category | Code | HTTP |
|---|---|---|
| Validation | `VALIDATION_ERROR` | 400 (unparseable request) or 422 (fails validation) |
| Not found | `NOT_FOUND` | 404 |
| Invalid state transition | `INVALID_STATE_TRANSITION` | 409 |
| Permission denied (tool) | `PERMISSION_DENIED` | Recorded on the invocation and execution. Not an HTTP error. |
| Provider/tool failure | `TOOL_FAILURE` | Recorded on the execution or invocation. Not an HTTP error. |
| Persistence or internal failure | `INTERNAL_ERROR` | 500 |

### 5.5 Security boundary
Initial local mode still requires:
- explicit tool allow/deny policy;
- no arbitrary shell execution by default;
- secret redaction in logs;
- path validation for file operations;
- clear distinction between trusted configuration and untrusted task/tool content.

## 6. Data flow: initial vertical slice

```mermaid
sequenceDiagram
    actor User
    participant API
    participant TaskSvc as Task & Execution
    participant Orch as Orchestration
    participant Agent as Agent Runtime
    participant Context
    participant Store

    User->>API: Submit objective
    API->>TaskSvc: Create task
    TaskSvc->>Store: Persist task + event
    User->>API: Request plan
    API->>Orch: Build and validate plan
    Orch->>Store: Persist plan (awaiting_approval)
    API-->>User: Plan awaiting approval
    User->>API: Approve plan
    API->>Orch: Approve
    Orch->>Store: Persist approval (actor, time) + event
    User->>API: Execute workflow
    API->>Orch: Start (guard: workflow is approved)
    loop each step in dependency order
        Orch->>TaskSvc: Create and start execution
        Orch->>Agent: Execute (skills + context references)
        Agent->>Context: Read context, write artifact
        Agent-->>Orch: Result + artifact references
        Orch->>TaskSvc: Complete or fail execution
        Orch->>Context: Hand off artifact references to dependents
    end
    API-->>User: Workflow result
```

## 7. API design

The API is a boundary for external clients. Request/response DTOs must be separate from domain entities and ORM models.

Initial route definitions are in `docs/api/API-CONTRACT.md`.

## 8. Deployment view

Initial local deployment:
- One Python application process, bound to localhost, with no login (D9). Run a single worker, because SQLite allows one writer (assumption).
- Execution runs inside the request (D1).
- One SQLite database file.
- One local artifact directory.
- Database and artifact paths come from configuration. Migrations run as an explicit command, not on import.
- No message broker or distributed worker required for the first vertical slice.

The Dashboard, when built, runs as a separate frontend process and communicates only through HTTP API.

## 9. Test strategy

- **Unit tests:** domain invariants, lifecycle transitions, plan validation, permission policy.
- **Contract tests:** API request/response and adapter contracts.
- **Integration tests:** persistence, task-to-execution flow, artifact metadata handoff.
- **End-to-end tests:** submit → plan → approve → mock execution → result.
- **Negative tests:** unapproved execution denied; invalid transition rejected; unauthorized tool call denied.

Tests must not require real model credentials or external network access, and must run with no Dashboard present.

| Scenario | Primary test level |
|---|---|
| AS-01 Plan approval gate | Integration, plus negative test |
| AS-02 Mock agent execution | End-to-end |
| AS-03 Skill composition | Unit and integration |
| AS-04 Artifact handoff | Integration |
| AS-05 Tool permission | Unit and negative test |
| AS-06 Core independence | End-to-end through HTTP API only |

## 10. Quality attributes and trade-offs

| Attribute | Design response | Trade-off |
|---|---|---|
| Modifiability | Modular monolith and explicit interfaces | Requires discipline around boundaries |
| Testability | Mock adapters and deterministic planner | Mock behavior is not equivalent to real model behavior |
| Traceability | Persisted lifecycle events and correlation IDs | Additional storage and schema work |
| Portability | Local SQLite and filesystem | Single-machine limits |
| Extensibility | Provider/tool adapters | Adapter contracts need versioning |
| Simplicity | No distributed infrastructure initially | Concurrency and throughput are limited |

## 11. Design decisions

### 11.1 Decided (recorded in ADR-0001)

D1 synchronous execution. D2 HTTP API only, no CLI in the first milestone. D3 Workflow owns approval. D4 reject and re-plan, with no plan editing in the first milestone. D5 per-agent tool allowlist, default deny. D7 file-based, read-only agent and skill registry. D9 localhost, no login, configured operator ID.

### 11.2 Open

Record each in an ADR before the stage that needs it.

| ID | Decision | Recommendation | Needed by |
|---|---|---|---|
| D6 | Retry as a new Execution row or an `attempt` counter | New Execution row per attempt, so terminal executions stay immutable. | Stage 8 |
| D8 | Artifact storage path and retention | None yet. | Stage 4 |
| D10 | Python package manager, supported OS, Python pin, event retention, model provider and credentials | Decide package manager, OS, and Python pin at Stage 0. Provider and credentials are not needed for the mock slice. | Stage 0 |

## 12. SDD acceptance checklist

- [ ] Module boundaries and dependency table (3.2) are understood and reviewed.
- [ ] Dependency direction is agreed.
- [ ] Domain model and lifecycle rules are reviewed.
- [ ] API contracts are reviewed.
- [ ] Approval gate is explicit and testable.
- [ ] Mock vertical slice is implementable without model-provider credentials.
- [ ] Persistence and artifact storage assumptions are documented.
- [ ] Open decisions D6, D8, and D10 are decided or tracked, not silently assumed.