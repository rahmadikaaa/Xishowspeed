# Development Steering — Agent Harness

- Read relevant project docs before implementing.
- Implement one stage from `docs/03-IMPLEMENTATION-PLAN.md` at a time.
- Do not implement the whole platform in one prompt.
- Inspect the repository before changing files.
- Present proposed file changes for broad changes and wait for approval.
- Use Python type hints for public interfaces.
- Validate all external input.
- Keep domain logic independent from infrastructure.
- Use dependency injection at system boundaries.
- Avoid global mutable state.
- Use structured logging and correlation IDs.
- Add unit/integration/contract tests with behavior.
- Do not commit secrets or real credentials.
- Do not add dependencies without rationale.
- Do not create empty abstractions merely to match a diagram.
- Run relevant tests after changes and report exact commands/results.
- Update API/domain/architecture docs when contracts change.
- Record significant decisions in `docs/adr/`.
