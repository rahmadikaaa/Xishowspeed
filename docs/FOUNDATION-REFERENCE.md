# Agent Harness — Core Project Foundation

**Document:** Foundation Specification  
**Version:** 0.1  
**Status:** Initial baseline — ready for review  
**Product direction:** Unified, Modular, Orchestrated AI Runtime  
**Deployment strategy:** Local-first  
**Development environment:** Kiro IDE  
**Development approach:** Hybrid — spec-driven architecture + agent-driven implementation

---

## 1. Purpose

Agent Harness is a reusable runtime for defining, coordinating, and executing AI agents. It provides a common foundation for agents, skills, tasks, workflows, context, tools, and execution artifacts.

The Core must be usable independently of any dashboard. A dashboard will later act as a control plane that communicates with the Core through stable APIs.

The first milestone is not a complete AI product. It is a small, testable runtime foundation that can accept a task, create an execution plan, run an agent with selected skills and tools, preserve context, and return traceable results.

## 2. Product definition

Agent Harness is a **Unified, Modular, Orchestrated AI Runtime**.

- **Unified:** agents, skills, tools, tasks, context, and artifacts work through shared contracts.
- **Modular:** capabilities can be added without rewriting the Core.
- **Orchestrated:** a planning layer coordinates agents, skills, dependencies, approvals, and execution.
- **Runtime:** the system owns execution lifecycle, state, events, results, and failures.

## 3. Goals

1. Provide a reusable runtime for multiple AI-agent use cases and projects.
2. Separate orchestration decisions from agent execution.
3. Allow one agent to use multiple skills.
4. Allow multiple agents to collaborate through tasks, shared context, and artifacts.
5. Make execution observable and traceable.
6. Keep the Core independent of the Dashboard.
7. Start local-first with a simple persistence layer and clear extension points.

## 4. Non-goals for the initial foundation

The initial foundation does not include:

- A full-featured dashboard.
- A video editor or media-generation capability.
- A large plugin marketplace.
- Advanced long-term memory or vector retrieval.
- Distributed execution across multiple machines.
- Complex multi-tenant deployment.
- A fully autonomous mode that executes every proposed plan without user approval.

These can be introduced as capability modules or later platform increments.

## 5. Architecture principles

### 5.1 Core-first

Build and validate the runtime before building the Dashboard. The Core must be executable and testable from the command line and through its API.

### 5.2 API boundary

The Dashboard communicates with the Core through an API. It must not import or manipulate Core internals directly.

### 5.3 Explicit contracts

Agents, skills, tasks, executions, workflows, context, artifacts, and tools must have explicit models and interfaces.

### 5.4 Dependency inversion

Core domain logic must not depend on a specific model provider, database, UI framework, or external tool vendor.

### 5.5 Human approval

The orchestration mode is **hybrid**:
1. The system proposes a plan.
2. The user can inspect the plan and reject it to request a new one. Editing a plan in place is a long-term goal, not part of the first milestone (ADR-0001 D4).
3. The user approves it.
4. The runtime executes the approved plan.
5. Execution status and results remain traceable.

### 5.6 Incremental complexity

Start with the smallest implementation that proves the contracts. Add queues, distributed workers, advanced memory, and provider-specific features only when required.

## 6. Core architecture

The Core consists of five cooperating engines/modules.

### 6.1 Agent & Skill Runtime

Responsibilities:
- Define and register agents.
- Define and register skills.
- Discover and load relevant skills for an agent.
- Support one agent using multiple skills.
- Build an execution context for an agent.
- Invoke the configured agent implementation through provider-neutral interfaces.

Initial concepts:
- `Agent`
- `AgentDefinition`
- `AgentRegistry`
- `Skill`
- `SkillDefinition`
- `SkillRegistry`
- `SkillLoader`
- `AgentExecutor`

### 6.2 Task & Execution Engine

Responsibilities:
- Accept task requests.
- Track task and execution lifecycle.
- Start, pause where supported, cancel, complete, and fail executions.
- Record execution events and outputs.
- Handle bounded retries and error reporting.
- Associate artifacts with tasks and executions.

Initial concepts:
- `Task`
- `Execution`
- `ExecutionStatus`
- `ExecutionEvent`
- `ExecutionResult`
- `ExecutionService`

### 6.3 Orchestration Engine

Responsibilities:
- Convert a user objective into a proposed plan.
- Decompose objectives into tasks or workflow steps.
- Select agents and skills based on declared capabilities.
- Define dependencies and execution order.
- Request user approval before execution.
- Coordinate approved workflow execution.
- Track workflow-level progress.

Initial concepts:
- `Workflow`
- `WorkflowStep`
- `ExecutionPlan`
- `PlanApproval`
- `Orchestrator`
- `AgentSelector`

The initial planner may be deterministic or rule-based. A model-backed planner can be added behind the same interface later.

### 6.4 Context & Memory Engine

Responsibilities:
- Maintain task-scoped context.
- Provide shared context to collaborating agents.
- Pass artifacts and relevant outputs between steps.
- Record execution history references.
- Define interfaces for future memory and retrieval implementations.

Initial concepts:
- `Context`
- `ContextEntry`
- `SharedContext`
- `Artifact`
- `ArtifactReference`
- `ContextService`
- `ArtifactStore`

MVP scope is basic task context, shared context, and artifact handoff. Advanced memory, semantic retrieval, and knowledge management are later extensions.

### 6.5 Tool Integration Layer

Responsibilities:
- Register available tools.
- Describe tool input/output contracts.
- Invoke tools through a common interface.
- Apply permission checks before invocation.
- Normalize tool results and errors.
- Keep provider-specific integrations outside domain logic.

Initial concepts:
- `Tool`
- `ToolDefinition`
- `ToolRegistry`
- `ToolInvocation`
- `ToolResult`
- `PermissionPolicy`
- `ToolExecutor`

## 7. Shared foundation

These are platform foundations used by the five engines, not separate product modules.

| Foundation | Responsibility |
|---|---|
| Configuration | Environment and application settings |
| Persistence | Store tasks, executions, plans, context, and artifact metadata |
| Event system | Publish lifecycle and domain events |
| Logging | Structured application and execution logs |
| Observability | Correlation IDs, execution trace, duration, and error details |
| Security | Permission checks and safe tool execution |
| Error handling | Consistent errors, retries, and failure states |

## 8. Logical architecture

```mermaid
flowchart TB
    UI[Future Dashboard / Control Plane]
    API[Core API]
    ORCH[Orchestration Engine]

    AGENT[Agent & Skill Runtime]
    TASK[Task & Execution Engine]
    CTX[Context & Memory Engine]
    TOOL[Tool Integration Layer]

    INFRA[Shared Foundation]
    CAP[Future Capability Modules]

    UI --> API
    API --> ORCH
    ORCH --> TASK
    ORCH --> AGENT
    ORCH --> CTX
    AGENT --> CTX
    AGENT --> TOOL
    TASK --> INFRA
    ORCH --> INFRA
    CTX --> INFRA
    TOOL --> INFRA
    CAP --> API
    CAP --> AGENT
    CAP --> TOOL
```

The diagram represents logical responsibilities, not a requirement to deploy each module as a separate service. The initial implementation should be a modular monolith.

## 9. Initial technology baseline

These are proposed defaults for the first implementation, subject to confirmation before code generation.

| Area | Proposed baseline | Rationale |
|---|---|---|
| Language | Python 3.12+ | AI ecosystem and runtime development |
| API | FastAPI | Typed, testable HTTP API |
| Validation | Pydantic | Explicit input/output contracts |
| ORM | SQLAlchemy | Persistence abstraction |
| Initial database | SQLite | Simple local-first setup |
| Migrations | Alembic | Controlled schema evolution |
| Dashboard later | Next.js + TypeScript | Separate control-plane frontend |
| Styling later | Tailwind CSS | Dashboard styling |
| Tests | pytest | Core and API testing |
| Packaging | pyproject.toml | Python project and dependency configuration |

Do not introduce Redis, a message broker, Kubernetes, or distributed workers in the initial foundation unless a demonstrated requirement justifies them.

## 10. Proposed repository structure

```text
agent-harness/
├── .kiro/
│   ├── steering/
│   │   ├── product.md
│   │   ├── architecture.md
│   │   └── development.md
│   ├── specs/
│   └── hooks/
│
├── docs/
│   ├── FOUNDATION.md
│   ├── architecture/
│   ├── domain/
│   └── decisions/
│
├── apps/
│   └── dashboard/              # Future; do not implement in Core milestone
│
├── src/
│   └── agent_harness/
│       ├── api/
│       ├── agents/
│       ├── skills/
│       ├── tasks/
│       ├── executions/
│       ├── orchestration/
│       ├── context/
│       ├── artifacts/
│       ├── tools/
│       ├── infrastructure/
│       │   ├── config/
│       │   ├── persistence/
│       │   ├── events/
│       │   ├── logging/
│       │   └── security/
│       └── main.py
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── contract/
│
├── examples/
├── scripts/
├── .env.example
├── .gitignore
├── pyproject.toml
├── README.md
└── LICENSE
```

The structure is a starting proposal. Keep module boundaries meaningful, but do not create empty abstractions or files solely to match the diagram.

## 11. Initial domain model

The first domain model should be deliberately small.

| Entity | Meaning | Important relationships |
|---|---|---|
| Agent | A named executor with declared capabilities and configuration | Can use many Skills |
| Skill | Reusable instructions or procedures | Can be assigned to many Agents |
| Task | A requested unit of work | Can have one or more Executions |
| Execution | One attempt to perform a Task or workflow step | Uses an Agent, Skills, Context, and Tools |
| Workflow | An ordered or dependency-based plan | Contains Workflow Steps |
| Workflow Step | One executable unit in a Workflow | References a Task and assigned Agent |
| Context | Information available during work | Can be task-scoped or shared |
| Artifact | A file or structured output produced during work | Linked to Task and Execution |
| Tool | A callable capability exposed to an Agent | Invoked through Tool Integration |

### 11.1 Initial lifecycle states

Task (a coarse summary; approval belongs to Workflow, ADR-0001 D3):
- `pending`
- `planned`
- `in_progress`
- `completed`
- `failed`
- `cancelled`

Execution:
- `queued`
- `running`
- `completed`
- `failed`
- `cancelled`

Workflow:
- `draft`
- `awaiting_approval`
- `approved`
- `running`
- `completed`
- `failed`
- `cancelled`

Workflow also has the terminal state `rejected`. Workflow Step statuses are `pending`, `running`, `completed`, `failed`, `skipped`, `cancelled`. See `docs/domain/DOMAIN-MODEL.md` for the full lifecycle.

Use explicit enums and validate allowed transitions. Do not allow arbitrary status changes.

## 12. Core execution contract

The first end-to-end vertical slice should support this flow:

```mermaid
sequenceDiagram
    actor User
    participant API
    participant Orchestrator
    participant Runtime
    participant Context
    participant Tool
    participant Store

    User->>API: Submit objective
    API->>Orchestrator: Create proposed plan
    Orchestrator->>Store: Save plan as awaiting approval
    API-->>User: Return plan for review
    User->>API: Approve plan
    API->>Orchestrator: Approve
    User->>API: Execute workflow
    API->>Orchestrator: Execute approved workflow
    Orchestrator->>Runtime: Dispatch step
    Runtime->>Context: Load task context
    Runtime->>Tool: Invoke permitted tool if needed
    Tool-->>Runtime: Return result
    Runtime->>Store: Save execution and artifact metadata
    Runtime-->>Orchestrator: Step result
    Orchestrator-->>API: Workflow status and result
    API-->>User: Return execution summary
```

For the first vertical slice, a mock agent and mock tool are acceptable. The purpose is to validate orchestration and execution contracts before integrating real model providers.

## 13. Initial API surface

Summary of the API surface. The authoritative routes and schemas are in `docs/api/API-CONTRACT.md`.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/tasks` | Submit a task objective |
| `GET` | `/tasks/{task_id}` | Retrieve task details |
| `GET` | `/tasks/{task_id}/executions` | List task executions |
| `POST` | `/tasks/{task_id}/plans` | Create a proposed plan |
| `POST` | `/workflows/{workflow_id}/approve` | Approve a proposed plan |
| `POST` | `/workflows/{workflow_id}/reject` | Reject a proposed plan |
| `POST` | `/workflows/{workflow_id}/execute` | Run an approved workflow (synchronous) |
| `POST` | `/executions/{execution_id}/cancel` | Request cancellation (P1, reserved) |
| `GET` | `/executions/{execution_id}` | Retrieve execution status and result |
| `GET` | `/agents` | List registered agents |
| `GET` | `/skills` | List registered skills |
| `GET` | `/tools` | List registered tools |

The API must expose DTOs/schemas, not internal ORM objects.

## 14. Kiro working agreement

Use Kiro to implement the project incrementally.

### Steering files

Create these initial steering documents:

- `product.md`: product purpose, goals, non-goals, and terminology.
- `architecture.md`: module boundaries, dependency rules, and architecture principles.
- `development.md`: coding standards, testing expectations, and implementation workflow.

### Spec-driven workflow

For each substantial capability:
1. Write requirements.
2. Review and agree on scope.
3. Write design and contracts.
4. Break the design into small implementation tasks.
5. Implement one vertical slice at a time.
6. Run tests.
7. Review architectural boundaries.
8. Update documentation and decisions.

Do not ask an agent to implement the entire platform in one prompt.

### Coding rules

- Prefer small, cohesive modules.
- Use type hints for public interfaces.
- Validate external inputs.
- Keep domain logic independent of infrastructure.
- Use dependency injection at system boundaries.
- Avoid global mutable state.
- Use structured logging.
- Add tests for domain behavior and lifecycle transitions.
- Never store secrets in source control.
- Do not add dependencies without explaining why they are needed.

## 15. Build sequence

These are implementation steps, not additional Core modules.

### Foundation milestone

1. Create repository and Python package configuration.
2. Add Kiro steering documents.
3. Add application configuration and environment validation.
4. Add logging and error conventions.
5. Add test and lint setup.
6. Add FastAPI application with health endpoint.
7. Add SQLite connection and migration baseline.
8. Verify the application starts locally and tests pass.

### Core milestone

9. Define domain models and lifecycle states.
10. Implement Agent and Skill registries.
11. Implement Task and Execution lifecycle.
12. Implement Context and Artifact handoff.
13. Implement Tool registry and permission boundary.
14. Implement hybrid Orchestration and plan approval.
15. Complete the mock-agent end-to-end vertical slice.

### Dashboard milestone

16. Define API contracts required by the control plane.
17. Create the Dashboard as a separate application.
18. Connect it to the Core API.
19. Add task, plan approval, execution, and log views.

Do not start steps 16–19 before the Core contracts are stable enough to consume.

## 16. Definition of Done — Foundation

The Foundation milestone is complete when:

- [ ] A clean repository exists with the agreed package structure.
- [ ] The Python environment can be installed from project configuration.
- [ ] Configuration is validated at application startup.
- [ ] Structured logging is available.
- [ ] FastAPI starts locally.
- [ ] `/health` returns a valid response.
- [ ] SQLite can be initialized through the persistence layer.
- [ ] A migration baseline exists.
- [ ] Automated tests run successfully.
- [ ] Kiro steering documents explain product, architecture, and development rules.
- [ ] Core can run without the Dashboard.

## 17. Architecture guardrails

1. Do not make the Dashboard the owner of business logic.
2. Do not make a specific LLM provider part of the domain model.
3. Do not make skills synonymous with agents.
4. Do not assume every task needs multiple agents.
5. Do not execute a proposed workflow before approval in the initial hybrid mode.
6. Do not treat artifacts as transient chat text; store references and metadata.
7. Do not let tools bypass permission checks.
8. Do not add advanced memory before basic context and handoff work.
9. Do not split the modular monolith into microservices prematurely.
10. Keep capability modules outside the Core and integrate them through stable contracts.

## 18. Open decisions

These decisions remain open and must be resolved deliberately rather than guessed:

- Exact package manager and environment tool.
- Python version pin and supported operating systems.
- Artifact storage location and file lifecycle.
- Retry model (new execution record or attempt counter).
- Model-provider integration and credentials strategy.
- Exact event persistence and retention policy.
- Whether dashboard and Core live in one repository or separate repositories.

For the first foundation pass, choose the simplest option that supports local development and can be replaced behind an interface.

## 19. First Kiro implementation prompt

Use this prompt after placing this document at `docs/FOUNDATION.md`:

> Read `docs/FOUNDATION.md` completely. We are implementing only the Foundation milestone, not the full Agent Harness.
>
> First inspect the repository. If it is empty, propose the minimal file and folder structure required for the Foundation milestone. Do not implement the five Core engines yet.
>
> Before changing files, present:
> 1. The proposed repository tree.
> 2. The Python project and dependency setup.
> 3. The configuration approach.
> 4. The logging and error-handling approach.
> 5. The test setup.
> 6. Any assumptions or unresolved decisions.
>
> Wait for approval before implementation.
>
> After approval, implement in small steps: project setup, Kiro steering files, configuration, logging, FastAPI health endpoint, SQLite persistence baseline, and tests.
>
> Keep the Core independent of the future Dashboard. Avoid unnecessary abstractions, microservices, distributed infrastructure, and premature AI-provider integrations.
>
> Run the tests and report changed files, commands executed, results, and remaining issues.

---

## 20. Status and change control

This document is the initial foundation baseline, not a claim that implementation is complete.

Any change to product direction, Core boundaries, orchestration mode, or technology baseline should be recorded as a decision before implementation diverges.

Suggested decision record format:

```text
Decision ID:
Date:
Context:
Options considered:
Decision:
Consequences:
Status: proposed | accepted | superseded
```
