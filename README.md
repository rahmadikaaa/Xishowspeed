# Agent Harness — Foundation Documentation Pack

**Version:** 0.1  
**Status:** Initial baseline for review  
**Product:** Unified, Modular, Orchestrated AI Runtime  
**Implementation environment:** Kiro IDE  
**Deployment direction:** Local-first

## Reading order

1. `docs/00-PRODUCT-CHARTER.md` — product purpose, scope, principles.
2. `docs/01-SYSTEM-REQUIREMENTS.md` — functional and non-functional requirements.
3. `docs/02-SOFTWARE-DESIGN-DESCRIPTION.md` — technical architecture and component design.
4. `docs/domain/DOMAIN-MODEL.md` — entities, relationships, invariants, lifecycle.
5. `docs/api/API-CONTRACT.md` — initial HTTP API contract.
6. `docs/03-IMPLEMENTATION-PLAN.md` — staged delivery and acceptance criteria.
7. `docs/adr/ADR-0001-INITIAL-ARCHITECTURE.md` — initial architecture decisions.
8. `.kiro/steering/` — persistent project instructions for Kiro.

## Scope of this pack

This pack defines the initial foundation and Core design. It does not claim that the system has been implemented. The initial implementation target is a local modular monolith with a provider-neutral Core API and a mock-agent vertical slice.

## Status notation

- **Baseline:** accepted working direction in this document set.
- **Proposed:** recommended technical choice pending explicit confirmation.
- **Open:** requires a deliberate decision before the affected implementation step.
- **Deferred:** intentionally excluded from the initial milestone.

## First action in Kiro

Open this folder as the project root. Ask Kiro to read the documentation in the reading order above, inspect the repository, identify inconsistencies or unresolved decisions, and propose a Foundation implementation plan. Kiro must not generate the entire platform in one pass. Follow `docs/03-IMPLEMENTATION-PLAN.md`.
