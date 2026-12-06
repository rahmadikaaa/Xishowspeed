# Architecture Steering — Agent Harness

Architecture style: local-first modular monolith with explicit module boundaries.

Dependency rules:
- Domain logic must not depend on FastAPI, SQLAlchemy, model-provider SDKs, external tools, or Dashboard code.
- API routes translate HTTP DTOs to application use cases.
- Application services coordinate domain operations.
- Infrastructure adapters implement persistence, filesystem, model, and tool interfaces.
- Dashboard communicates through HTTP API only.

Core modules:
1. Agent & Skill Runtime
2. Task & Execution Engine
3. Orchestration Engine
4. Context & Memory Engine
5. Tool Integration Layer

Shared foundations: configuration, persistence, events, logging, observability, security, error handling.

Do not introduce microservices, Redis, message brokers, Kubernetes, or distributed workers without a documented requirement and ADR.

Orchestration must enforce approval before execution in the initial hybrid mode.
Use mock agents/tools and deterministic planning for tests. Never require real model credentials for the core test suite.
