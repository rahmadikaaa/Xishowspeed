# 03 — Implementation Plan

## Delivery principle

Implementation is incremental. Each stage must have a working result and tests before the next stage begins. These steps are delivery increments, not additional Core modules.

Decisions D1–D5, D7, and D9 are recorded in `docs/adr/ADR-0001-INITIAL-ARCHITECTURE.md`. Open decisions D6, D8, and D10 are listed per stage below.

## Stage 0 — Repository Foundation

Deliver:
- Python project/package configuration.
- Kiro steering documents.
- Typed configuration, including the operator ID (D9).
- Structured logging.
- Error response conventions (API Contract section 7).
- FastAPI app and health endpoint, bound to localhost.
- SQLite/Alembic baseline (proposed).
- pytest setup and CI-ready commands.

Open decision to settle first: D10 (package manager, supported OS, Python pin).

Acceptance:
- Fresh environment can install project dependencies.
- Application starts locally.
- `GET /health` succeeds.
- Tests pass without network access.

## Stage 1 — Domain Contracts

Deliver:
- Domain entities/value objects, including `Event` and `ExecutionSkill`.
- Task, Workflow, Workflow Step, and Execution status enums.
- Lifecycle transition policies, including the Task summary rules in the Domain Model.
- Agent, Skill, Tool, Context, Artifact contracts.

Acceptance:
- Invalid transitions are rejected.
- Domain tests do not require database or API.
- Public interfaces are typed.

## Stage 2 — Agent & Skill Registry

Deliver:
- Agent and skill definition files, loaded into a read-only registry at startup (D7).
- Agent-skill association.
- Skill loader.
- Mock agent executor.

Acceptance:
- An agent can be registered and resolved.
- One agent can load multiple skills.
- Missing/incompatible skill references fail clearly.

## Stage 3 — Task & Execution

Deliver:
- Task creation/retrieval.
- Execution creation and lifecycle, recording loaded skills (id and version).
- Event recording in the same transaction as each state change.
- Result/error representation.

Acceptance:
- Task and execution lifecycle tests pass.
- Every transition creates an event.
- Execution result is traceable to task.

## Stage 4 — Context & Artifact Handoff

Deliver:
- Task context service.
- Shared context access policy.
- Artifact metadata store.
- Local artifact storage adapter (if approved).

Open decision to settle first: D8 (artifact storage path and retention).

Acceptance:
- A later workflow step can reference an earlier step's artifact.
- Context visibility is scoped and tested.
- Artifact metadata includes checksum and storage reference.

## Stage 5 — Tool Integration

Deliver:
- Tool registry.
- Tool schema validation.
- `PermissionPolicy` port with a per-agent allowlist of tool IDs, default deny (D5).
- Mock tool adapter.
- Tool invocation records.

Acceptance:
- Allowed tool invocation succeeds.
- Denied invocation never calls the adapter and is recorded with `PERMISSION_DENIED`.
- Invocation outcome is traceable to execution.

## Stage 6 — Orchestration & Approval

Deliver:
- Deterministic plan builder.
- Plan validator.
- Approval/rejection use cases. Rejection returns the task to `pending`. A new plan gets the next `plan_version` (D4).
- Sequential workflow runner, executing synchronously (D1).
- Dependency validation and result aggregation.

Acceptance:
- Plan is persisted awaiting approval.
- Execution is impossible before approval.
- A second plan cannot be created while one is awaiting approval, approved, or running.
- After rejection, a new plan version can be created.
- Approved workflow executes eligible steps in dependency order.
- Workflow status and results are traceable.

## Stage 7 — Core API and End-to-End Validation

Deliver:
- API routes from API Contract, except the reserved cancel route.
- Request/response DTOs.
- Integration tests.
- End-to-end mock workflow, driven through the HTTP API only (D2).

Acceptance:
- User can submit objective, obtain plan, approve it, execute mock agent, and retrieve result via API.
- Dashboard and CLI are not required.
- Tests run without real LLM credentials or external network.

## Stage 8 — Cancellation and Bounded Retries (P1)

Deliver:
- Cancellation of executions that are not terminal, and the `POST /executions/{execution_id}/cancel` route.
- Bounded retry with an explicit configured maximum (FR-TE-007).
- Events for cancellation and each retry attempt.

Open decision to settle first: D6 (retry as new Execution row or `attempt` counter). Revisit D1 here, because cancelling a running execution needs execution that does not block the request.

Acceptance:
- A cancel request on a terminal execution is rejected with `409`.
- Retries stop at the configured maximum. Unbounded retry is impossible.
- Every attempt is traceable to its step and task.
- Cancelled work records `cancelled` on execution and step, with events.

## Stage 9 — Dashboard (separate milestone)

Only after Core API contracts are stable:
- Create separate Next.js application (proposed).
- Connect through HTTP API only.
- Add task list/detail, plan review/approval, execution status, and logs.
- Do not duplicate orchestration or domain rules in frontend.

## Implementation rules for Kiro

1. Read the relevant documentation before each stage.
2. Inspect the current repository and report existing state.
3. Propose file changes before broad refactoring.
4. Implement only the active stage.
5. Add tests with each behavior.
6. Run tests and report exact results.
7. Update docs when a contract changes.
8. Record significant design changes as ADRs.
9. Do not add dependencies or infrastructure without rationale.
10. Stop and ask when an Open decision blocks implementation.
