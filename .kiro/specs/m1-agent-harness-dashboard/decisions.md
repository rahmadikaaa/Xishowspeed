# M1 — Decision Record (T-00)

Recorded by the implementer when the operator issued the instruction "execute M1 per the Spec, use the approved decisions". The operator's instruction is treated as approval of the **recommended defaults** in `requirements.md` §8 for the decisions below. Nothing else is treated as approved. If the operator disagrees with any row, say so and the affected tasks are redone.

Decider: operator (by execution instruction). Date: 2026-07 (session of M1 execution). Recorded in the spec folder, not `docs/adr/`, because T-25 requires the M1 change set to touch nothing under `docs/`. Move to an ADR if the owner wants one.

## Class A (T-00)

| ID | Decision applied | Note |
|---|---|---|
| OD-DB-01 | `docs/` pack is the M0 baseline. | Confirmed per default. |
| OD-DB-02 | Build against the mock adapter now. Runtime adapter is verified against recorded API Contract samples only. | **Live Core verification is NOT done.** The repository contains no Core (`src/agent_harness/` is absent), so Stage 7 has not happened. |
| OD-DB-08 | `apps/dashboard` in this repository. | |
| OD-DB-09 | Next.js, TypeScript (strict), Tailwind CSS. Package manager: npm. Node: `>=20.9`. Tests: Vitest + Testing Library (jsdom). Lint: ESLint (`eslint-config-next`). | Package manager, Node pin and test tools are the implementer's choice inside the approved stack. Flagged for the owner (D10). |

## Class B, applied as defaults but NOT approved

| ID | Default used | Effect |
|---|---|---|
| OD-DB-17 | Custom SVG/DOM rendering, no graph or Gantt library. | T-19, T-21 built this way. No dependency added. |
| OD-DB-03 | Not decided. The plan file **adapter** is built and tested. **No real plan file is created.** | The runtime source shows "no plan data" until the owner approves a plan source. The proposed schedule in `tasks.md` is not converted. |

## Class C

Defaults in `requirements.md` §8 are used as written (OD-DB-05, 06, 07, 10 to 16).
