# Agent Harness Dashboard (M1)

Read-only control plane for Agent Harness. It talks to the Core over HTTP `GET` only and holds no business logic.
Spec: `.kiro/specs/m1-agent-harness-dashboard/`. Decisions: `docs/adr/ADR-0002-DASHBOARD-M1-DECISIONS.md` (repo root).

## Run

Requires Node >= 20.9 and npm. From `apps/dashboard`:

```
npm install
npm run dev        # http://localhost:3000, mock source by default
```

## Test and check

```
npm test             # Vitest + jsdom, no Core, network or credentials needed
npm run lint
npm run typecheck
npm run build
npm run traceability # requirement -> task / design / test check (NFR-DB-008)
```

## Configuration

Copy `.env.example` to `.env.local`. All variables are optional and none holds a credential.

| Variable | Default | Meaning |
|---|---|---|
| `NEXT_PUBLIC_DASHBOARD_SOURCE` | `mock` | `mock` or `runtime`. The banner always shows which one is active. |
| `NEXT_PUBLIC_CORE_BASE_URL` | `http://localhost:8000/api/v1` | Runtime source only. Only this host is contacted. |
| `NEXT_PUBLIC_POLL_INTERVAL_MS` | `0` | Polling interval. `0` disables polling. No SSE or WebSocket. |
| `NEXT_PUBLIC_DASHBOARD_PLAN_SOURCE` | `none` | `file` or `none`. Runtime plan source. |
| `DASHBOARD_PLAN_FILE` | `plan/m1-plan.json` | Plan file read server-side by `/api/plan` when the plan source is `file`. |

## Mock versus runtime

| | Mock | Runtime |
|---|---|---|
| Data | Fictional fixtures, every record `provenance: "mock"`, "MOCK DATA" label shown | Core responses, validated at the adapter boundary |
| Requests | None | `GET /health`, `/agents`, `/skills`, `/tools`, `/tasks/{id}`, `/tasks/{id}/executions`, `/workflows/{id}`, `/executions/{id}` |
| Missing capability | n/a | The view says "not available from the current source" and names the Core gap (G-01 to G-06). Mock data never fills a gap. |
| Unreachable Core | n/a | "Core not reachable". No silent fallback to mock. |

Switching is configuration only. View code does not change.

**Status:** the runtime adapter is verified against recorded API Contract samples only. It has not been run against a live Core, because Core Stage 7 does not exist in this repository yet.

## Views

Overview `/`, Agents `/agents`, Skills `/skills`, Tools `/tools`, Tasks `/tasks`, Workflows `/workflows`, plus Plan `/plan`, Timeline `/timeline`, Execution graph `/workflows/{id}/graph`, Creative flows `/flows`.
No action controls are rendered in M1. `ActionSlot` components render nothing until an `ActionPort` exists.

## Further reading

- `docs/close-out.md`: traceability result, Core gap list G-01 to G-06, open decisions, estimate comparison.
- `docs/performance-report.md`: render and selection timings (input to OD-DB-13).
- `docs/a11y-walkthrough.md`: keyboard walkthrough and output-safety note.
