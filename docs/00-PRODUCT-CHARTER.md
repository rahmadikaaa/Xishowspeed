# 00 — Product Charter

## 1. Product identity

**Name:** Agent Harness  
**Definition:** Unified, Modular, Orchestrated AI Runtime.

Agent Harness is a reusable runtime for defining, coordinating, and executing AI agents. It connects agents, skills, tasks, workflows, context, tools, and artifacts through explicit contracts.

## 2. Vision

Provide a dependable local-first foundation where a user can describe an objective, inspect a proposed execution plan, approve it, and have one or more agents execute it with traceable context, tool use, and outputs.

## 3. Problem statement

AI work commonly becomes fragmented across prompts, tools, agents, files, and manual handoffs. Without a shared runtime, it is difficult to:
- Reuse agent and skill definitions.
- Coordinate multi-step work.
- Preserve task context and artifacts between agents.
- Control when tools are allowed to execute.
- Inspect execution progress, failures, and outputs.
- Reuse the same runtime across different capability areas.

## 4. Product goals

1. Provide a reusable Agent and Skill Runtime.
2. Manage task and execution lifecycles consistently.
3. Propose and coordinate workflows through hybrid orchestration.
4. Provide task-scoped and shared context with artifact handoff.
5. Integrate tools through a registry and permission boundary.
6. Keep the Core independent from any Dashboard.
7. Support future capability modules without changing Core contracts.

## 5. Non-goals for initial release

- Full visual dashboard implementation.
- Video editing or media generation.
- Distributed execution and multi-node scheduling.
- Multi-tenant SaaS platform.
- Marketplace for agents, skills, or tools.
- Advanced long-term memory, vector search, or knowledge graph.
- Autonomous execution of unapproved plans.
- Provider-specific agent framework lock-in.

## 6. Users and operating model

### Primary user
A single local operator/developer who configures agents, skills, tools, and initiates tasks.

### Operating model
1. User submits an objective.
2. Orchestrator proposes a plan.
3. User reviews the plan and may reject it to request a new plan. Editing a plan in place is a long-term goal. The first milestone does not include it (ADR-0001 D4).
4. User approves the plan.
5. Runtime executes approved steps.
6. User inspects status, logs, artifacts, and result.

## 7. Product principles

- Core-first: build and validate runtime before Dashboard.
- Local-first: optimize for a single-machine development and operating model.
- Modular monolith first: preserve module boundaries without premature microservices.
- Human-in-the-loop: plan approval is required before execution.
- Provider-neutral: model and tool vendors are adapters, not domain concepts.
- Explicit contracts: use typed inputs, outputs, events, and lifecycle states.
- Traceability: executions must be inspectable.
- Incremental delivery: prove one vertical slice at a time.

## 8. Core product modules

1. Agent & Skill Runtime
2. Task & Execution Engine
3. Orchestration Engine
4. Context & Memory Engine
5. Tool Integration Layer

Shared infrastructure supports all five modules: configuration, persistence, event handling, logging, observability, security, and error handling.

## 9. Future control plane

The Dashboard is a separate application that consumes Core APIs. It will eventually manage agents, skills, tasks, plans, approvals, executions, tools, permissions, context, and artifacts. It is not part of the first Core implementation milestone.

## 10. Success criteria

The initial Core is successful when a user can submit an objective, receive a proposed plan, approve it, execute a mock agent workflow, hand off context/artifacts, and inspect a traceable result through the HTTP API without requiring a Dashboard. A CLI is deferred (ADR-0001 D2).
