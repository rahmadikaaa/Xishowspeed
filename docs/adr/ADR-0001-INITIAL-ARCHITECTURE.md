# ADR-0001 — Initial Architecture

- **Status:** Accepted for the architecture decisions and D1–D5, D7, D9. The technology table remains proposed. D6, D8, and D10 remain open.
- **Date:** 2026-12-06
- **Decision owners:** Project owner
- **Scope:** Agent Harness initial Core

## Context

Agent Harness needs a reusable Core for agent execution, orchestration, context, tools, and artifacts. The first release is local-first and will be developed in Kiro. The Dashboard is a future control plane and must not own Core business logic.

## Decision

Adopt the following initial architecture:

1. Modular monolith, not microservices.
2. Core API separated from future Dashboard.
3. Five Core modules:
   - Agent & Skill Runtime
   - Task & Execution Engine
   - Orchestration Engine
   - Context & Memory Engine
   - Tool Integration Layer
4. Shared infrastructure for configuration, persistence, events, logging, observability, security, and error handling.
5. Hybrid orchestration: plan first, human approval, then execution.
6. Local-first deployment.
7. Provider-neutral interfaces with mock implementations for initial tests.

### Design decisions from the SDD review (2026-12-06)

| ID | Decision | Alternative not chosen |
|---|---|---|
| D1 | Execution is synchronous and in-process in the first milestone. The state machine stays compatible with background execution. | Background worker and `202` responses |
| D2 | The first milestone exposes the HTTP API only. A CLI is deferred. | CLI in the first milestone |
| D3 | Workflow owns approval state. Task status is a coarse summary with no approval states. | Approval states on both Task and Workflow |
| D4 | No plan editing in the first milestone. The user rejects a plan and requests a new one, which creates a new Workflow with the next `plan_version`. Plan editing stays on the long-term roadmap and needs its own ADR when scheduled. | Editing a draft plan in place |
| D5 | Tool permission is a per-agent allowlist of tool IDs, default deny, behind a `PermissionPolicy` port. | Per-tool policy only, or allow by default |
| D7 | Agent and skill definitions are files in the repository, loaded into a read-only registry at startup. Each execution records the agent ID and the ID and version of each loaded skill. | Database-managed definitions |
| D9 | The local API binds to localhost and has no login. `requested_by` and `approved_by` are the configured operator ID. | Local authentication in the first milestone |

Consequences:
- D1: `POST /workflows/{id}/execute` returns the final result. Cancellation and retries wait for a later stage (Implementation Plan Stage 8).
- D3 and D4: the Domain Model removes approval states from Task and adds `plan_version`.
- D5 and D7: the Domain Model adds `allowed_tool_ids` to Agent and an `ExecutionSkill` record.
- D9: the API reserves `401` and `403`.

Still open: D6 (retry as a new Execution row or an attempt counter), D8 (artifact storage path and retention), and D10 (package manager, supported OS, Python pin, event retention, model provider and credentials). Each must be decided before the stage that needs it (see the Implementation Plan).

## Proposed technology choices

| Area | Proposed choice |
|---|---|
| Language | Python 3.12+ |
| API | FastAPI |
| Validation | Pydantic |
| Persistence mapping | SQLAlchemy |
| Initial database | SQLite |
| Migrations | Alembic |
| Tests | pytest |
| Future Dashboard | Next.js + TypeScript |

These are proposed defaults, not irreversible decisions. Confirm package manager, supported OS, and exact versions before implementation.

## Consequences

### Positive
- Simple local development.
- Core can be tested without Dashboard.
- Clear extension points for real model and tool providers.
- Avoids early operational complexity.
- Human approval provides a control boundary.

### Negative / trade-offs
- A modular monolith requires code review discipline to preserve boundaries.
- SQLite and local execution limit concurrency and multi-user deployment.
- Sequential workflow execution is less performant than parallel scheduling.
- Provider-neutral interfaces require adapter design.
- Synchronous execution (D1) blocks the request until the workflow ends.
- No plan editing (D4) means a small change to a plan costs a full reject and re-plan.
- No authentication (D9) is safe only on a single-user machine with localhost binding.

## Alternatives considered

### Microservices from the beginning
Rejected for initial release because deployment and operations complexity are not justified by current scope.

### Dashboard-first implementation
Rejected because UI should consume stable Core contracts rather than determine runtime architecture.

### Provider-specific framework as the domain core
Rejected because it creates unnecessary vendor/framework coupling. Provider SDKs may be used behind adapters.

## Revisit when

- Multiple machines must execute tasks concurrently.
- Multiple users require isolation and authentication.
- Workload requires durable distributed queues.
- A chosen model provider imposes material architectural constraints.
- Artifact size/volume exceeds local filesystem assumptions.
- Workflows run long enough that a blocked request is a problem, or cancellation is needed (D1).
- Plan editing is scheduled (D4).
- The API is reachable from outside localhost (D9).
