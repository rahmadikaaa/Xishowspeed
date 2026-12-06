# ADR-0002 — Dashboard M1 Class A Decisions

- **Status:** Accepted
- **Date:** 2026-12-06
- **Decision owners:** Project owner (decider for all decisions below)
- **Scope:** Agent Harness Dashboard, milestone M1 (spec `.kiro/specs/m1-agent-harness-dashboard`, task T-00)

## Context

`requirements.md` §8 lists open decisions for the Dashboard. Four are Class A and block the start of implementation (OD-DB-01, OD-DB-02, OD-DB-08, OD-DB-09). Two Class B decisions (OD-DB-03, OD-DB-17) block named tasks and are recorded here as well. On 2026-12-06 the owner accepted the recommended default for each. This ADR does not modify M0 documents or the API Contract.

## Decisions

| ID | Class | Decision | Decider | Date |
|---|---|---|---|---|
| OD-DB-01 | A | The `docs/` pack is confirmed as the M0 baseline. No `.kiro/specs/` M0 spec exists. | Project owner | 2026-12-06 |
| OD-DB-02 | A | M1 may build against the mock adapter now. The runtime adapter is verified against a live Core only after Core Stage 7. | Project owner | 2026-12-06 |
| OD-DB-08 | A | The Dashboard lives in `apps/dashboard` in this repository. | Project owner | 2026-12-06 |
| OD-DB-09 | A | Stack: Next.js, TypeScript, Tailwind CSS. The implementer chooses the package manager, Node pin, and test tooling in T-01 and records each with a rationale. | Project owner | 2026-12-06 |
| OD-DB-03 | B | Planning data (operations, phases, milestones, schedule, estimates) comes from a structured plan file in this repository. The Dashboard reads it. It lives outside the Core. Estimates stay `proposed` until the owner approves them. | Project owner | 2026-12-06 |
| OD-DB-17 | B | Gantt and graphs use custom SVG/DOM rendering. No graph or Gantt library. A later library needs a rationale entry in `design.md` §13. | Project owner | 2026-12-06 |

## Consequences

- OD-DB-01: requirements and design trace to the `docs/` pack as the baseline.
- OD-DB-02: Phases 1 to 6 may start now using the mock adapter. Live runtime verification (T-06) waits for Core Stage 7 acceptance.
- OD-DB-08: T-01 scaffolds `apps/dashboard`. It stays a separate application inside the repository, with no import of Core code (ADR-0001, Core API separated from Dashboard).
- OD-DB-09: package manager, Node pin, and test tooling remain open until T-01, which records them with rationale. D10 in ADR-0001 is related but separate.
- OD-DB-03: T-15 reads a plan file. The runtime plan source is empty until a file exists, and the view shows "no plan data". No Core change is needed (gap G-05 stays Dashboard-side).
- OD-DB-17: T-19 and T-21 are unblocked and add no rendering dependency.

## Not decided here

Class C decisions (OD-DB-05 to OD-DB-16, excluding merged ones) stay open and deferrable.
