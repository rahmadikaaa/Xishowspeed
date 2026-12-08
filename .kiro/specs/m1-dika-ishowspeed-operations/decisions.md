# Decisions: DIKA × ISHOWSPEED Operations

**Status of every decision below: PROPOSED by the architect, except D-01, D-02, and D-17, which Dika accepted on 2026-12-06 (T-00).** Dika has not approved the others. They were made to keep the specification moving, and each can be overridden. Decisions inherited from the project documents are in `requirements.md` §4 (C-01 to C-18) and are not repeated here.

**Format:** ID, decision, rationale, trade-offs, consequence, and the question or task that depends on it. "Class A" means it blocks the start of implementation and is confirmed in task T-00.

## 1. Technology and structure

### D-01 (Class A). Separate app `apps/ops`, outside the Core and the Dashboard
- **Status:** Accepted. Answered by Dika (owner), via user prompt in the Kiro session, 2026-12-06 ("accept all defaults").
- **Decision:** Build the module as `apps/ops` in this repository. It imports nothing from the Core or the Dashboard and talks to them through no code.
- **Rationale:** The Core does not exist, so there is nothing to build on. The Dashboard is read-only and holds no business logic (ADR-0002). This module needs writes, workflow rules, and its own data. Harness guardrail 10 says capability modules live outside the Core and integrate through stable contracts.
- **Alternatives:** (a) Extend the Dashboard: breaks its read-only M1 scope. (b) Wait for the Core: blocks all progress, against the owner's Agile direction. (c) A separate repository: more overhead for one owner, and cross-references to the docs break.
- **Trade-off:** A second Next.js app to maintain. Accepted.
- **Open:** OQ-10 (repository location).

### D-02 (Class A). Next.js + TypeScript (strict) + Tailwind, one process
- **Status:** Accepted. Answered by Dika (owner), via user prompt in the Kiro session, 2026-12-06 ("accept all defaults"). Includes `better-sqlite3` (D-03) as the stack named in the T-00 confirmation.
- **Decision:** One full-stack Next.js App Router application: UI pages, route handlers for `/api/v1`, services in the same process.
- **Rationale:** Reuses the stack, tooling, and Node pin already used by the Dashboard (Next.js, TypeScript, Tailwind, npm, Node >= 20.9, Vitest, ESLint). One process, one language, no CORS, no extra service.
- **Alternatives:** Python FastAPI plus a separate frontend (matches the planned Core but doubles the moving parts and the languages for a single-user tool). A plain Node HTTP server with static pages (less to install, but loses routing, forms, and the Dashboard's tooling).
- **Trade-off:** Next.js is heavier than the problem needs. Accepted for reuse and familiarity. Domain code stays framework-free (D-05), so the UI shell can be replaced later.

### D-03. SQLite through `better-sqlite3`, plain SQL migrations, no ORM
- **Decision:** `better-sqlite3` with numbered `.sql` migrations tracked by `PRAGMA user_version`, and hand-written repositories. WAL mode, foreign keys on.
- **Rationale:** Local-first, single file, easy backup, consistent with the Harness choice of SQLite. Synchronous API makes transactions simple and deterministic. SQLite CHECK constraints and partial unique indexes carry several project rules (VERIFIED evidence, AI disclosure, single debut item) at the lowest layer.
- **Alternatives:** `node:sqlite` (built in, but still experimental and needs a newer Node than the repository pins). Drizzle or Prisma (extra dependency and generation step for roughly 35 tables). Postgres (a server to run, not justified).
- **Trade-off:** `better-sqlite3` is a native module, so installation needs a prebuilt binary or a toolchain. If install fails, `node:sqlite` is the fallback. Hand-written SQL needs discipline, handled by the repository-only-SQL rule.

### D-04. `zod` for input validation
- **Decision:** zod schemas at every route handler and for seed files and environment variables.
- **Rationale:** One small dependency covers all trust boundaries, and infers TypeScript types for DTOs. Required by NFR-03.
- **Alternatives:** Hand-written validators (more code, more bugs).

### D-05. Domain logic is pure TypeScript, separated from HTTP and the database
- **Decision:** State machines, gates, lint, hashing, KPI math, and report assembly live in `src/domain` with no imports from Next.js or the database.
- **Rationale:** Mirrors the Harness rule that domain logic is independent of infrastructure, makes the project's rules testable without a database, and keeps the rules in one place so the API, UI, and any future agent cannot bypass them.
- **Trade-off:** One more layer than a quick CRUD app. The rules are the product, so it is justified.

### D-06. All mutations go through the API, reads may use services in server components
- **Decision:** The UI changes data only by calling `/api/v1`. Server components may read through application services using the session's permissions.
- **Rationale:** One enforcement path for writes, plus the same API a future agent or script will use.
- **Trade-off:** Two read paths exist (service and API). Both call the same service methods with the same permission check.

### D-07. No chart library, queue, cache server, or background worker
- **Decision:** Tables and simple CSS bars only. No Redis, broker, cron, or worker. Overdue and cadence are computed on read.
- **Rationale:** Matches the Harness rule to avoid infrastructure without a demonstrated need. The data volume is small.
- **Revisit when:** a chart is needed (add a library with a rationale entry), or time-based reminders are required (then decide how to run a scheduler).

### D-08. Lint rules are literal phrases, not regular expressions
- **Decision:** Guardrail lint matches case-insensitive literal phrases.
- **Rationale:** No ReDoS risk, easy for the owner to edit, no regex knowledge needed.
- **Trade-off:** Misses paraphrases. Lint is a warning aid, not a safeguard. Human review (the checks in G-04) remains the control.

## 2. Domain and rules

### D-09. The markdown canon stays authoritative. The app imports it and detects drift
- **Decision:** The app seeds canon items from curated JSON that records the SHA-256 of `knowledge/02-creative-canon.md`. It never writes the markdown. When the file's hash differs, the Canon screen warns. The owner then reviews and updates canon items through change requests.
- **Rationale:** Avoids two competing sources of truth without a decision, and keeps the repository's existing rule that the canon is the source of truth.
- **Alternatives:** (a) The app becomes the source of truth and the markdown is generated: a bigger change that needs Dika's decision. (b) Parse the markdown on every start: fragile.
- **Trade-off:** Manual re-sync when the document changes. Accepted for MVP.
- **Open:** whether the canon moves into the app later (not decided).

### D-10. Approval is bound to a content hash
- **Decision:** The owner's approval stores a SHA-256 of the approval-relevant fields. Changing them invalidates the approval and the checks, and returns the item to `in_review`.
- **Rationale:** Prevents a silent edit after approval (the project's core worry: approved decisions drifting silently).
- **Trade-off:** Small edits to a caption require re-approval. Intended. Fields outside the hash (due date, responsible member) do not trigger it.

### D-11. Confirmed role is required before a task can be assigned
- **Decision:** A task assignee must hold at least one `confirmed` project role. Panji is seeded `proposed`.
- **Rationale:** Implements C-17 and the rule not to treat proposed structures as commitments.
- **Trade-off:** Early planning tasks cannot name Panji. A free-text "proposed helper" note covers that. The owner can confirm his role at any time in one click.
- **Assumption A-07:** `knowledge/06` says Dika asked Panji to help record. The project source says that his commitment is not confirmed. The stricter reading is used.

### D-12. UI language is Indonesian, code and API are English
- **Decision:** A single message catalog `i18n/id.ts`. No i18n framework.
- **Rationale:** Dika and the community are Indonesian, and the agent docs default to Indonesian. A catalog file keeps strings out of components so a second language can be added.
- **Open:** OQ-05.

### D-13. Time: store UTC, display and group by Asia/Jakarta
- **Decision:** All stored timestamps are UTC ISO 8601. Dates (`due_date`, metric periods, week starts) are Asia/Jakarta calendar dates. The zone is a setting.
- **Rationale:** Matches the Harness API convention and avoids ambiguity for weekly reporting (Monday to Sunday).

### D-14. Metrics are period-based, null means unavailable
- **Decision:** A snapshot holds values for a period, not lifetime totals. Overlapping periods for one publication are rejected. Null is stored and shown as "not available", never zero. Reach and returning viewers are not presented as exact totals across posts.
- **Rationale:** Matches the "do not invent missing metrics" rule. Platforms vary in what they expose, and Dika can enter weekly insight figures directly.
- **Alternative:** Cumulative snapshots with differences: more accurate per post, but needs two entries per post and more error handling.
- **Open:** OQ-07 (rate formulas), OQ-09 (which metrics exist).

### D-15. Single `audit_log` written in the same transaction as every change
- **Decision:** Append-only table, enforced by triggers, written by the application service layer. No separate event bus.
- **Rationale:** Required for trust and for the "decision traceability" the project needs, with minimal machinery.
- **Trade-off:** Audit rows store before and after JSON, which grows the file. Acceptable at this volume.

### D-16. Optimistic concurrency with `row_version` only on content items and tasks
- **Decision:** `expected_version` on `PATCH` of content items and tasks. Other tables rely on unique constraints and state checks.
- **Rationale:** These are the only entities two people are likely to edit at once. Cheap and clear.

## 3. Security and operations

### D-17 (Class A). Local credentials, three system roles, bound to localhost
- **Status:** Accepted. Answered by Dika (owner), via user prompt in the Kiro session, 2026-12-06 ("accept all defaults"). Roles: owner, contributor, viewer.
- **Decision:** Username and password login (scrypt), cookie sessions stored in SQLite, roles `owner`, `contributor`, `viewer`. One owner. Server binds to 127.0.0.1. No default password. Remote access is out of scope.
- **Rationale:** The requirement lists users, roles, and access control, and the app holds personal comments. The Harness's "no login" decision (D9) fits a single-operator Core, not a multi-person project tool. Node's built-in `crypto.scrypt` needs no dependency.
- **Alternatives:** An external identity provider (infrastructure, not needed). No login (violates the requirement and the "owner approves" model, because identity matters).
- **Trade-off:** Password handling is our code to get right. Tests cover it (T-03, T-24).
- **Open:** OQ-06.

### D-18. The system never talks to social platforms
- **Decision:** No platform SDK, API client, scraper, or webhook. Publication, replies, and outreach are logged by humans after they act.
- **Rationale:** The brief says not to assume platform API availability, and the project rules forbid autonomous external action (C-15).
- **Consequence:** A test asserts that the application makes no outbound network calls.

### D-19. Backup is a command, restore is manual
- **Decision:** `npm run backup` (SQLite online backup) and `npm run export` (JSON). Restore means stopping the app and replacing the file.
- **Rationale:** Enough for one machine. Automating restore adds risk and complexity.

### D-20. In-memory login rate limiter
- **Decision:** A small in-memory limiter keyed by username and IP.
- **Shortcut:** resets on restart and works only with one process. Replace it with a persisted limiter if the app is ever exposed or run as several processes.

## 4. Scope and delivery

### D-21. MVP = Phase 1 + Phase 2
- **Decision:** The MVP delivers the workspace, team, content, production, and publishing logging, with every guardrail enforced. Community (P3) and Analytics (P4) are specified but follow.
- **Rationale:** The owner's priority order (foundation, publishing, community, analytics), and the 30-day plan needs content and publishing tracking before there is community data or metrics. An end-to-end slice from idea to a logged publication proves the rules early.
- **Consequence:** The MVP acceptance scenario (`requirements.md` §9) stops at publication logging and the audit trail.

### D-22. Tests do not need browsers, networks, or credentials
- **Decision:** Vitest for domain, service, API, and component tests. No browser end-to-end tool in the MVP.
- **Rationale:** Matches the Dashboard's tooling and the Harness rule that tests never need real credentials. The API-level acceptance test covers the full flow.
- **Revisit when:** a UI flow regresses in ways component tests do not catch.

### D-23. The decision log is part of the app, not a replacement for ADRs
- **Decision:** `decision` records project decisions (creative, team, CTA). Architecture decisions stay in `docs/adr/` and in this file.
- **Open:** OQ-08 (whether this table also serves the future agent).

## 5. Assumptions (technology and delivery)

| ID | Assumption | Risk if false |
|---|---|---|
| TA-1 | Node >= 20.9 and npm are available (same as the Dashboard). | Install `node` or adjust the pin. |
| TA-2 | `better-sqlite3` prebuilt binaries exist for the Node version and OS (Windows). | Use `node:sqlite` fallback (D-03). |
| TA-3 | One to five users, one machine, tens of thousands of rows at most. | Revisit database and hosting. |
| TA-4 | The source documents quoted in the seeds are complete. The engagement strategy file was supplied and audited (`requirements.md` section 1.1). | Reconcile Phases 2 to 4. |
| TA-5 | The owner enters metrics by hand from platform insight screens. | If exports exist, add CSV import later. |

## 6. Unresolved decisions

| ID | Decision needed | Needed by | Default until decided |
|---|---|---|---|
| OQ-01 | Engagement strategy file | Resolved. File supplied and audited | A-01 |
| OQ-02 | Final debut duration | Before final edit (not a build blocker) | Open canon item |
| OQ-03 | Panji's confirmed role | Before assigning him tasks | `proposed` |
| OQ-04 | Delegated approval of routine replies | Before T-27 | Owner only |
| OQ-05 | UI language | **Answered 2026-12-06 by Dika, via user prompt in the Kiro session: Indonesian UI labels.** | Indonesian |
| OQ-06 | Who else uses it, and remote access | Before sharing beyond one machine | One machine |
| OQ-07 | Rate formulas | Before T-32 | Views as denominator |
| OQ-08 | App as decision store for the future agent | When agent Increment 6 starts | Not decided |
| OQ-09 | Which metrics Dika can read per platform | Before T-31 | All optional |
| OQ-10 | Repository location (`apps/ops` or separate) | **Answered 2026-12-06 by Dika, via user prompt in the Kiro session: code lives in this repository (`apps/ops`).** | `apps/ops` |
| OQ-11 | Who drafts canon changes from chat decisions | T-06 | Contributor drafts, owner approves |
| OQ-12 | Panji's role: strategy says "Creative & Production Lead", `knowledge/06` says "Recording support" only | **Answered 2026-12-06 by Dika, via user prompt in the Kiro session: role stays `recording_support`, status `proposed` (not Creative & Production Lead).** | `recording_support`, `proposed` |
| OQ-13 | Baseline week: first week of any publishing, or first week after the debut | Before T-31 | First week of any publishing (A-11) |

## 7. Decisions explicitly not taken

- No migration of the canon into the app as source of truth (D-09).
- No integration with the Agent Harness Core or agents in the MVP (`design.md` §3).
- No hosting, domain, or remote access plan.
- No analytics charts, no scheduling or reminder engine, no notifications.
- No publishing to platforms, in any phase of this spec (D-18). A later phase would need its own spec and owner approval.

## Implementation notes

- **T-01/T-02 layout:** Next.js owns src/app for routes, so application services go in src/services (not src/app as design §2.4 says).
- **T-02 dependencies (D-03):** etter-sqlite3 (+ @types/better-sqlite3) for the database. 	sx (dev) runs the TypeScript migrate script (
pm run migrate) without a second build step. Migration SQL lives in src/infra/db/migrations/ and is read from disk by the runner, which is used only by scripts and tests; route handlers read only PRAGMA user_version.

- **T-08 to T-11:** one migration, `004_production.sql`, holds creative items, tasks (with `task_dependency`), assets, and the append-only `review_event` history. Approved creative text is locked by a trigger; locked-item errors reuse `LOCKED_CANON_ITEM`. Editing approved content moves it back to `review` (event `reopened`).
- **T-12:** Gantt is CSS bars from `domain/task.ts#buildTimeline` (D-07, no chart library). UI strings are in `src/i18n/id.ts`.
- **T-13:** `npm run seed` (`src/infra/db/seed.ts`) is idempotent and never touches CI-0001 (created by migration 003). Dika gets a confirmed `project_owner` role so tasks can be assigned to him (D-11). Panji stays `proposed`. No assets were seeded: the sources name no asset files.
