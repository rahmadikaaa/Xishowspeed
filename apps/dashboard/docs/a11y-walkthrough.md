# Keyboard walkthrough and output-safety note (T-27)

Requirements: NFR-DB-005 (accessibility), NFR-DB-006 (local-first, output safety).
Tests: `tests/a11y-safety.test.tsx`. Run: `npx vitest run tests/a11y-safety.test.tsx` (from `apps/dashboard`).

## What was verified, and how

All keyboard checks run in **jsdom with `@testing-library/user-event`**. They prove that elements are in the tab
order, that handlers react to the keys listed, and that the DOM changes as expected. **Nothing was checked in a real
browser**: focus-ring visibility, screen-reader announcements (`aria-live`, `aria-label` wording), real scrolling of
focused SVG/Gantt items into view, color contrast, zoom and touch are not verified.

Every view also gets one generic check: each control is a tab stop (no `tabindex="-1"`, every `role="button"` that is
not a `<button>` has `tabindex="0"`), and pressing Tab visits all controls in DOM order.

## Per view

| View (route) | Keyboard path | Checked in jsdom | Not verified in a browser |
|---|---|---|---|
| Shell (all routes) | Tab: Refresh, then 9 nav links (Overview, Agents, Skills, Tasks, Workflows, Creative flows, Tools, Plan & progress, Timeline) | Tab order and count | Visible focus ring, `aria-current` announcement |
| Overview (`/`) | Tab to the Agents/Skills/Tools count links and the Plan and Timeline links | Tab order | Link activation (Next router) |
| Agents, Skills, Tools (`/agents`, `/skills`, `/tools`) | Tab to an id button; Enter or Space selects (`aria-pressed`), again clears; detail appears | Select and clear with Enter and Space (agents); tab order (all three) | Live-region announcement of the detail panel |
| Tasks list (`/tasks`) | Tab to the task id input, type an id, Enter opens `/tasks/<id>`; task id links are tab stops | Input and Enter calls the router with the encoded path; tab order | Navigation itself |
| Task detail (`/tasks/[id]`) | Tab to the workflow link; executions table is read-only | Tab order | Link activation |
| Workflows list, Workflow detail (`/workflows`, `/workflows/[id]`) | Tab through id links, plan-version links, graph link; id input with Enter as for tasks | Tab order | Link activation |
| Execution graph (`/workflows/[id]/graph`) | Tab to a node (SVG `role=button`, `tabindex=0`); Enter or Space selects and toggles; Escape clears; inspector neighbours are `<button>`s (Enter or Space follows); "Show as text" button swaps to the text alternative | Reach a node by Tab, select with Enter, follow an upstream link with Space, Escape clears, text alternative toggles by keyboard | Focus ring on SVG nodes, screen-reader reading of the node `aria-label`, behaviour of a 500-node graph by keyboard |
| Creative flows (`/flows`) | Same as the execution graph; the document picker is a native `<select>` | Reach a node, Enter, follow a neighbour button | Native `<select>` behaviour across browsers |
| Plan and progress (`/plan`) | Read-only tree, milestones, checklist table. No custom controls | Tab order (none beyond links) | Table navigation with a screen reader |
| Timeline (`/timeline`) | Tab to a row button: Enter selects (`aria-pressed`), Escape clears; collapse buttons toggle `aria-expanded`; Zoom buttons; "Show as table" swaps to the text alternative | Row select and Escape, collapse with Enter, table toggle with Enter | Scrolling the focused row into view, bar clicks |

### Known limit

Gantt bars and milestone markers have `onClick` for mouse users only. They are not focusable, which is intended: the
row button in the left column is the keyboard path to the same selection and carries the full description in its
`aria-label`. The text alternative for graphs and the timeline is a toggle, not a second always-visible copy.

## Output safety (NFR-DB-006.2)

Untrusted values are rendered as React text children. Test input is `<img src=x onerror=alert(1)><b>bold</b><i>it</i>`.
Each test asserts the literal string appears and that no `img`, `b`, `i`, `script`, `iframe` or `[onerror]` element exists.

| Field | Covered by |
|---|---|
| Task objective (list, detail), execution error text | `tasks-view.test.tsx`, plus list/detail with markup in other task fields in `a11y-safety` |
| Error code, message, correlation id, issue list (Core and adapter errors) | `a11y-safety` |
| Node labels (canvas, text view) | `graph-canvas.test.tsx` |
| Node attributes, status, type, graph title (creative) | `creative-flow.test.tsx`, `a11y-safety` |
| Workflow step name, objective, agent, skills (table, graph inspector) | `a11y-safety` |
| Graph validation findings echoing node and edge ids | `a11y-safety` |
| Agent, skill, tool descriptions and names | `registries.test.tsx` |
| Payload values: skill and tool input/output schemas, policy ref | `a11y-safety` |
| Plan titles, requirement refs, data problems, milestones (plan, timeline chart, table, unscheduled, overview) | `a11y-safety` |
| Health values from the Core | `a11y-safety` |

Note: the Dashboard has no event or payload view yet (`queryEvents` is gap G-03). "Payload values" are the schema
objects shown as JSON in the skill and tool details. Add a case when an events view exists.

## Local-first (NFR-DB-006.1)

- Static scan of every file under `src`: no URL other than the `http://localhost` default Core URL in `config.ts`; no CDN,
  analytics, `next/font/google`, `@import url(...)`, remote `<link>/<script>/<img>`, raw-HTML API, `sendBeacon`,
  `XMLHttpRequest`, `WebSocket` or `EventSource`. Only `data/http-adapter/index.ts` and `data/plan-source/client.ts` call `fetch`.
- Runtime adapter with a recording fake: every request, including hostile ids (`//evil.example/x`, `http://evil.example/x`,
  `@evil.example`), is a GET under the configured base URL. Seven runtime views render with the global `fetch` spied: it is never called.
- Mock source across five views: no network call.
- Plan file client: only `GET /api/plan` (same origin).

Not verified: a real browser's network panel on a built app (`next build`), and the `/api/plan` server route's own file
access (T-25 covers read-only seams). Fonts are system fonts (`globals.css`).
