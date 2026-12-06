# 01 — System Requirements Specification

## 1. Purpose

This document defines the initial functional and non-functional requirements for Agent Harness Core. Requirements are implementation-neutral unless a proposed technology is explicitly noted.

## 2. Scope

Included:
- Agent and skill registration/discovery.
- Task creation and lifecycle.
- Workflow planning and approval.
- Execution coordination and lifecycle.
- Task/shared context.
- Artifact metadata and handoff.
- Tool registration, invocation boundary, and permission checks.
- Execution events, logs, and traceability.
- Local API and persistence foundation.

Excluded:
- Dashboard UI.
- Production-grade distributed workers.
- Advanced semantic memory.
- Media/video capability implementation.
- Marketplace and multi-tenant administration.
- CLI (deferred; ADR-0001 D2).
- Editing a plan in place (deferred; in the first milestone a plan is rejected and a new one requested; ADR-0001 D4).
- API authentication (ADR-0001 D9).

## 3. Actors

| Actor | Description |
|---|---|
| User | Submits objectives, reviews plans, approves execution |
| Orchestrator | Builds plans and coordinates workflow steps |
| Agent Runtime | Executes assigned work using skills and permitted tools |
| Tool Adapter | Invokes an external or local capability |
| System Operator | Configures runtime, storage, and permissions |

## 4. Functional requirements

### Agent & Skill Runtime

- **FR-AG-001:** The system shall register and retrieve agent definitions.
- **FR-AG-002:** Each agent definition shall declare identity, description, capabilities, configuration reference, and supported skills.
- **FR-AG-003:** The system shall register and retrieve skill definitions.
- **FR-AG-004:** An agent shall be able to use multiple skills.
- **FR-AG-005:** Skill loading shall produce a deterministic, inspectable set of skill instructions for an execution.
- **FR-AG-006:** The system shall not assume that a skill is an agent or that every agent has only one skill.

### Task & Execution Engine

- **FR-TE-001:** The system shall create a task from a user objective.
- **FR-TE-002:** A task shall have a unique identifier, status, creation time, and input payload.
- **FR-TE-003:** The system shall create one or more executions associated with a task.
- **FR-TE-004:** Each execution shall record its assigned agent, selected skills, start/end times, status, and result/error reference.
- **FR-TE-005:** The system shall validate lifecycle transitions.
- **FR-TE-006:** The system shall support cancellation requests.
- **FR-TE-007:** Retry behavior shall be bounded and explicitly configured; unbounded retry is prohibited.
- **FR-TE-008:** Execution events shall be recorded for traceability.

### Orchestration Engine

- **FR-OR-001:** The system shall convert a user objective into a proposed execution plan.
- **FR-OR-002:** A plan shall contain ordered or dependency-linked workflow steps.
- **FR-OR-003:** Each step shall identify its objective and proposed agent/skill assignment, where known.
- **FR-OR-004:** The system shall support user review and approval of a plan.
- **FR-OR-005:** The system shall not execute a plan before approval in the initial operating mode.
- **FR-OR-006:** The user shall be able to reject a plan.
- **FR-OR-007:** The initial planner may use deterministic rules and mock planning; model-backed planning shall be behind an interface.
- **FR-OR-008:** The orchestrator shall coordinate step dependencies and aggregate workflow status.

### Context & Memory Engine

- **FR-CM-001:** The system shall provide task-scoped context.
- **FR-CM-002:** The system shall provide shared context to explicitly authorized workflow steps.
- **FR-CM-003:** The system shall allow an execution to reference prior step outputs.
- **FR-CM-004:** The system shall store artifact metadata and references.
- **FR-CM-005:** The system shall distinguish context entries from artifacts.
- **FR-CM-006:** The initial release shall not require vector search or advanced long-term memory.

### Tool Integration Layer

- **FR-TL-001:** The system shall register tools with identity, description, input schema, output schema, and permission requirements.
- **FR-TL-002:** Tools shall be invoked through a common interface.
- **FR-TL-003:** Tool invocations shall be associated with an execution.
- **FR-TL-004:** Permission checks shall occur before tool invocation.
- **FR-TL-005:** Tool results and errors shall be normalized.
- **FR-TL-006:** Tool adapters shall not be allowed to bypass the permission boundary.

### API and Operations

- **FR-API-001:** The system shall expose a health endpoint.
- **FR-API-002:** The system shall expose APIs for task submission and retrieval.
- **FR-API-003:** The system shall expose APIs for plan review/approval/rejection.
- **FR-API-004:** The system shall expose APIs for execution status and cancellation.
- **FR-API-005:** The system shall expose read APIs for registered agents, skills, and tools.
- **FR-OPS-001:** The system shall use structured logs.
- **FR-OPS-002:** Requests and executions shall have correlation identifiers.
- **FR-OPS-003:** Configuration and secrets shall not be hard-coded.

## 5. Non-functional requirements

- **NFR-REL-001 Reliability:** Invalid lifecycle transitions must be rejected consistently.
- **NFR-OBS-001 Observability:** A user must be able to trace a task to its plan, workflow steps, executions, tool calls, and artifacts.
- **NFR-MOD-001 Modularity:** Domain logic in one Core module must not import another module's infrastructure implementation.
- **NFR-SEC-001 Security:** Tool invocation must pass through a permission check.
- **NFR-SEC-002 Secrets:** Secrets must be provided through environment/configuration mechanisms and excluded from source control.
- **NFR-TEST-001 Testability:** Domain rules must be testable without network access or real model providers.
- **NFR-PORT-001 Portability:** Initial development and execution must be possible on a supported local developer machine.
- **NFR-PERF-001 Performance:** No hard throughput target is set for the local MVP; baseline latency and execution duration should be measured before optimization.
- **NFR-MAINT-001 Maintainability:** Public interfaces must be typed and documented.
- **NFR-PRIV-001 Data handling:** Local task data and artifacts must have documented storage locations and deletion behavior before broader use.

## 6. Requirement priorities

- **P0:** required for Foundation/Core vertical slice.
- **P1:** required for a useful initial Core.
- **P2:** later enhancement.

| Requirement group | Priority |
|---|---|
| Health, config, logging, persistence baseline | P0 |
| Task, plan, approval, mock execution | P0 |
| Agent/skill registry and contracts | P0 |
| Basic task context and artifact handoff | P0 |
| Tool registry and permission boundary | P1 |
| Cancellation and bounded retries | P1 |
| Advanced memory/retrieval | P2 |
| Dashboard | P2 / separate milestone |

## 7. Acceptance scenarios

### AS-01: Plan approval gate
Given a task objective, when the orchestrator creates a plan, then the plan is persisted in a reviewable state and no execution starts until the user approves it.

### AS-02: Mock agent execution
Given an approved plan with one mock step, when execution is started, then the assigned mock agent runs and the task receives a traceable result.

### AS-03: Skill composition
Given an agent with multiple registered skills, when an execution is prepared, then all selected skills are loaded and associated with the execution.

### AS-04: Artifact handoff
Given a completed workflow step that produces an artifact, when a dependent step starts, then that step can reference the artifact through its execution context.

### AS-05: Tool permission
Given a tool invocation without required permission, when the agent requests the tool, then invocation is denied and a traceable permission error is recorded.

### AS-06: Core independence
Given the Dashboard is absent, when the Core is started and called through the HTTP API, then the task-plan-approval-execution flow remains usable.
