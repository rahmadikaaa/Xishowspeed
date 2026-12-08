# Implementation Plan: DIKA × ISHOWSPEED Operations

**Status:** Draft. No task is started. All task boxes are unchecked.
**Spec:** `requirements.md`, `design.md`, `decisions.md` in this folder. Task IDs match `tasks.meta.json`.
**Location of code:** `apps/ops/` (D-01).

## Rules for the implementer

1. Do tasks in dependency order. One task at a time. A task is done only when its acceptance criteria hold and its verification has been run, with the exact commands and results reported.
2. Do not change the Core, the Dashboard, `docs/api/`, or the agent documentation. Do not change the markdown canon.
3. Preserve the project constraints in `requirements.md` §4. Never add a platform integration, an automatic send or post, or a default password.
4. Add no dependency beyond those in `decisions.md` (D-02 to D-04) without a rationale entry in `decisions.md`.
5. Domain rules live in `src/domain` and are the only place that decides transitions and gates (D-05). SQL lives in repositories only.
6. Tests use no network and no credentials. Use fictional data in tests.
7. When a task hits an unanswered question in `requirements.md` §11, use the stated default, note it in the task report, and continue. Stop only for Class A items (T-00).
8. Effort numbers are **proposed** working days for one implementer, including that task's tests. They are not approved.

**Legend.** `Phase`: P1 Operational Foundation, P2 Publishing Operations, P3 Community Operations, P4 Analytics. `MVP`: yes for P1 and P2. `Req`: requirement IDs. `Dep`: tasks that must be done first. Status boxes: `[ ]` not started.

**Standard verification commands** (from `apps/ops`, once T-01 exists): `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Each task's "Verify" adds what is specific.

## Summary

| Phase | Tasks | Effort (wd, proposed) | MVP |
|---|---|---|---|
| P1 Operational Foundation | T-00 to T-17 (18 tasks) | 39.0 | Yes |
| P2 Publishing Operations | T-18 to T-25 (8 tasks) | 15.5 | Yes |
| P3 Community Operations | T-26 to T-30 (5 tasks) | 12.0 | No |
| P4 Analytics | T-31 to T-34 (4 tasks) | 9.5 | No |
| **Total** | **35 tasks** | **76.0** | MVP = 54.5 |

**MVP critical path:** T-00 → T-01 → T-02 → T-04 → T-06 → T-08 → T-10 → T-12 → T-16 → T-17 → T-18 → T-19 → T-20 → T-22 → T-25 (with T-09 feeding T-10, and T-03, T-05, T-13 as parallel branches).

**Parallelism after T-02:** T-03 and T-04 can run together. T-09 (pure domain) can start right after T-01. T-13 (UI shell) can start after T-03.

## Phase 0 — Gate

- [x] **T-00 Confirm Class A decisions**
  - **Phase/MVP:** P1, yes. **Req:** none (gate). **Dep:** none. **Effort:** 0.5
  - **Description:** Get Dika's decision on the items that block starting: D-01 (separate app `apps/ops`), D-02 (Next.js stack), D-17 (local login and roles), OQ-10 (repository location), OQ-05 (UI language), and OQ-12 (Panji's role: the engagement strategy and the agent docs disagree). OQ-13 (baseline week) can wait until T-31.
  - **Outcome:** `decisions.md` status lines for D-01, D-02, D-17 changed from PROPOSED to Accepted (or revised), and OQ-05, OQ-10, OQ-12 answered. OQ-01 is resolved: the strategy file was audited (`requirements.md` §1.1).
  - **Acceptance:** Each Class A item has a recorded answer, who gave it, and a date. No later task contradicts an answer.
  - **Verify:** Read the updated `decisions.md`. Owner confirmation is quoted in the task report.

## Phase 1 — Operational Foundation (MVP)

- [x] **T-01 Scaffold the ops application**
  - **Phase/MVP:** P1, yes. **Req:** NFR-01, NFR-13, NFR-15. **Dep:** T-00. **Effort:** 1.0
  - **Description:** Create `apps/ops` with Next.js (App Router), TypeScript strict, Tailwind, ESLint, Vitest with Testing Library. Add typed environment config (zod) that fails fast, a structured JSON logger with correlation ID support, injectable clock and id generator, `npm run init-env` (writes `.env.local` with a random session secret), `.env.example`, and `.gitignore` entries for `data/`, `.env.local`, `.next/`. Implement `GET /api/v1/health`.
  - **Outcome:** A running skeleton with the standard scripts and an import-boundary lint rule (domain may not import infra, next, or the database).
  - **Acceptance:** Health returns `{status, version, schema_version}`. Missing or short `OPS_SESSION_SECRET` stops startup with a clear message. `data/` and `.env.local` are ignored by git. A test fails if a file under `src/domain` imports from `next`, `better-sqlite3`, or `src/infra`.
  - **Verify:** Standard commands. `curl http://127.0.0.1:3100/api/v1/health`. `git status` shows no secrets or data files.

- [x] **T-02 Database layer and migration 001**
  - **Phase/MVP:** P1, yes. **Req:** NFR-04, FR-WS-007, FR-TM-001, FR-TM-003. **Dep:** T-01. **Effort:** 1.5
  - **Description:** Add `better-sqlite3` connection (WAL, foreign keys, busy timeout), a migration runner using numbered `.sql` files and `PRAGMA user_version`, migration 001 from `design.md` §5.1, and a test helper that builds an in-memory database through the real migrations.
  - **Outcome:** `npm run migrate` creates the foundation tables. Tests can open a fresh migrated database.
  - **Acceptance:** Running migrate twice changes nothing. Foreign keys are enforced. Updating or deleting an `audit_log` row fails with `AUDIT_APPEND_ONLY`. A second `owner` member fails the unique index. A member with a username but no password hash fails the CHECK. An unknown `user_version` higher than the code supports stops with an error.
  - **Verify:** `npm test -- tests/infra/db` and the standard commands.

- [x] **T-03 Authentication, sessions, and permission policy**
  - **Phase/MVP:** P1, yes. **Req:** FR-TM-006, NFR-02. **Dep:** T-02. **Effort:** 2.0
  - **Description:** Implement scrypt password hashing and verification, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, SHA-256 hashed session tokens, idle (8 h) and absolute (7 d) expiry, the in-memory login limiter (D-20), the same-origin and JSON-only checks for mutations, and the permission table from `design.md` §9 with a `requirePermission` helper. Add `npm run seed:owner` (interactive, no default password, minimum 12 characters).
  - **Outcome:** A route can declare a permission and reject unauthenticated or unauthorized callers consistently.
  - **Acceptance:** Wrong user and wrong password return the same 401 message. The sixth failure within 15 minutes returns 429. The cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` on HTTPS. Expired and revoked sessions return 401. A route with no registered permission fails a coverage test. No password or token appears in logs. `seed:owner` refuses a short password and a second owner.
  - **Verify:** `npm test -- tests/auth`, and a manual login and logout through `curl` with cookie jar.

- [x] **T-04 API foundation and audit service**
  - **Phase/MVP:** P1, yes. **Req:** NFR-05, NFR-06, NFR-07, NFR-08, NFR-09, FR-WS-007. **Dep:** T-02. **Effort:** 1.5
  - **Description:** Add the error classes and envelope (codes and statuses from `design.md` §7), zod request helpers returning 400 or 422 correctly, pagination helper, correlation ID handling (`X-Correlation-Id` in, echoed out), a transactional `withTransaction` helper that always writes the audit row inside the transaction, and the `row_version` check helper (`STALE_VERSION`).
  - **Outcome:** One shared way to write route handlers and services.
  - **Acceptance:** Every error code maps to its documented status. A failing operation leaves no data change and no audit row. A successful mutation writes exactly one audit row with actor, action, entity, correlation ID, and before and after JSON. 500 responses contain no stack trace.
  - **Verify:** `npm test -- tests/platform`. A test enumerates mutating routes (as they are added) and fails if one writes no audit row.

- [x] **T-05 Team, project roles, and role assignments**
  - **Phase/MVP:** P1, yes. **Req:** FR-TM-001, FR-TM-002, FR-TM-003, FR-TM-005. **Dep:** T-03, T-04. **Effort:** 2.0
  - **Description:** Implement members (create, update, deactivate, credentials), the project role catalogue, role assignments with owner-only confirm, decline, and end, and the responsibility endpoint. Pure transition table in `src/domain/team`.
  - **Outcome:** Endpoints under "Team" in `design.md` §7.1.
  - **Acceptance:** New assignments start `proposed`. Only the owner can confirm, decline, or end (others get 403). Invalid transitions return 409. Members are deactivated, never deleted. The responsibility response marks proposed roles distinctly and lists open tasks without a confirmed assignee.
  - **Verify:** Domain tests for the transition table. Service and API tests for permissions. `npm test -- tests/team`.

- [ ] **T-06 Workspace foundation: project, canon, guardrails, lint rules, drift**
  - **Phase/MVP:** P1, yes. **Req:** FR-WS-001, FR-WS-002, FR-WS-003, FR-WS-004, FR-CP-009. **Dep:** T-03, T-04. **Effort:** 3.0
  - **Description:** Migration 002 (all workspace tables in `design.md` §5.2). Implement project get and update (owner), canon read, versions, owner edit of unlocked items, change requests (create, approve, reject, withdraw) with version creation in one transaction, the locked-item trigger, guardrail and lint-rule endpoints, and `GET /canon/drift` comparing the stored SHA-256 with the source file named by `OPS_CANON_SOURCE`.
  - **Outcome:** The canon registry works and protects locked content.
  - **Acceptance:** A direct update of a locked body returns 409 `LOCKED_CANON_ITEM` through the API, and raw SQL is blocked by the trigger. Approving a change request creates version n+1 and keeps version n readable, with the reason. A contributor can file but not decide. Drift is reported when the file hash differs. A lint rule shorter than 3 characters is rejected. Nothing writes to the markdown file.
  - **Verify:** `npm test -- tests/workspace`, including a test that opens the migrated database and tries a raw `UPDATE` on a locked item.

- [ ] **T-07 Decision log**
  - **Phase/MVP:** P1, yes. **Req:** FR-WS-005. **Dep:** T-06. **Effort:** 1.5
  - **Description:** Implement decision list, propose, confirm, and reject. Confirm with `supersedes_id` marks the other decision `superseded` in the same transaction. Codes are sequential `DEC-0001`.
  - **Outcome:** Endpoints under "Workspace" for decisions.
  - **Acceptance:** A contributor-created decision is always `proposed`. Only the owner confirms or rejects. Superseding in one transaction either changes both rows or neither. A decision cannot supersede itself or a non-confirmed decision.
  - **Verify:** `npm test -- tests/workspace/decision`.

- [ ] **T-08 Claim register**
  - **Phase/MVP:** P1, yes. **Req:** FR-WS-006. **Dep:** T-06. **Effort:** 2.0
  - **Description:** Implement claim list, create, update, and `POST /claims/{id}/status` following the transitions in `design.md` §6.5. The database CHECK requires evidence for `VERIFIED`.
  - **Outcome:** Claim endpoints and a status transition table in `src/domain/claims`.
  - **Acceptance:** Setting `VERIFIED` without source URL, checked date, source type, and evidence summary is rejected at the API (422) and by the database. Only the owner can set `VERIFIED`, `DISPUTED`, `OUTDATED`, or `DO_NOT_USE`. A contributor can set `CHECKING` and add evidence. Every change is audited.
  - **Verify:** `npm test -- tests/workspace/claims`.

- [ ] **T-09 Content domain module (pure logic)**
  - **Phase/MVP:** P1, yes. **Req:** FR-CP-002, FR-CP-005, FR-CP-006, FR-CP-007, FR-CP-008, FR-CP-009, FR-CP-010, FR-PR-004, FR-PR-005. **Dep:** T-01. **Effort:** 3.0
  - **Description:** In `src/domain/content`: the transition table (`design.md` §6.1), gate evaluators G-01 to G-11 as pure functions over a typed snapshot, the lint engine (literal, case-insensitive), the canonical content hash, and a `evaluateTransition()` that returns allowed or the list of failed gates with reasons. Add the same for publications (R-1 to R-3) in `src/domain/publication`.
  - **Outcome:** All project approval rules are defined and tested without a database.
  - **Acceptance:** Every (from, to) pair is tested as allowed or denied. Each gate has at least one passing and one failing test, including: unverified claim blocks, claim with approved usage passes, `DO_NOT_USE` always blocks, CTA text without approval blocks, debut CTA without a confirmed `cta` decision blocks, AI asset without the check blocks, stale check hash blocks, pending canon change blocks the debut, lint warnings not acknowledged block. The hash is the same for reordered keys and arrays and changes when any hashed field changes. Lint does not interpret regex characters.
  - **Verify:** `npm test -- tests/domain`. Line coverage of `src/domain/content` and `src/domain/publication` at or above 95 percent (proposed threshold, reported).

- [ ] **T-10 Content items, checks, and approval (migration 003)**
  - **Phase/MVP:** P1, yes. **Req:** FR-CP-001, FR-CP-002, FR-CP-003, FR-CP-004, FR-CP-005, FR-CP-006, FR-CP-007, FR-CP-008, FR-CP-009, FR-CP-010, NFR-06. **Dep:** T-04, T-05, T-08, T-09. **Effort:** 4.0
  - **Description:** Migration 003 (content, check, approval, links, asset, task tables from `design.md` §5.3). Implement content list and filters, create, update with `expected_version`, transition, `GET /content/{id}/gates` (dry run), link claims and assets, owner-only check confirmation, `approve`, `request-changes`, and `derive`. Hash invalidation on edits to approved or scheduled items. Refuse edits to items that have a published publication.
  - **Outcome:** Full content lifecycle through P1 states, driven by the domain module.
  - **Acceptance:** Quick idea capture works with only title and type. Only the owner can approve (403 otherwise). A failed approval returns 409 `GUARD_FAILED` listing every failed gate. Editing a hashed field after approval returns the item to `in_review`, deletes its checks, and writes an `invalidated` approval row. A second `is_debut` item is rejected by the unique index. `STALE_VERSION` is returned on a stale write. The debut item exposes no editable dialogue field. A derived item has `source_item_id` and its own lifecycle.
  - **Verify:** `npm test -- tests/content` using the real migrations. Include the approval flow from `design.md` §6.6 up to approval.

- [ ] **T-11 Asset registry**
  - **Phase/MVP:** P1, yes. **Req:** FR-PR-003, FR-PR-004. **Dep:** T-10. **Effort:** 1.5
  - **Description:** Implement asset list, create, update, and linking to content items. Enforce the AI disclosure rule at the API and database.
  - **Outcome:** Asset endpoints.
  - **Acceptance:** An `ai_generated` asset without a disclosure note is rejected (422 and CHECK). Linking an AI asset to an item makes G-04 require `ai_visuals_not_misrepresented`. Assets hold a location reference only. There is no upload endpoint.
  - **Verify:** `npm test -- tests/production/assets`.

- [ ] **T-12 Tasks and production steps**
  - **Phase/MVP:** P1, yes. **Req:** FR-PR-001, FR-PR-002, FR-PR-005, FR-TM-004. **Dep:** T-05, T-10. **Effort:** 2.5
  - **Description:** Implement task list and filters, create, update, transition (`design.md` §6.3), the confirmed-role assignment rule, and `generate-tasks` from templates by content type (the debut template includes the open items from the source: script for Scenes 2 to 4, verification of statistics, storyboard, footage and AI visual list, voice-over recording, music and sound design, edit, subtitles, review).
  - **Outcome:** Task endpoints and templates in `src/domain/task`.
  - **Acceptance:** Assigning to a member without a confirmed role returns 409 `ROLE_NOT_CONFIRMED`, and succeeds after the owner confirms. `blocked` without a reason returns 422. `generate-tasks` run twice creates no duplicates. A `done` task sets `completed_at`. The G-03 review gate counts only non-review stages.
  - **Verify:** `npm test -- tests/production/tasks`.

- [ ] **T-13 UI shell, Indonesian catalog, and login**
  - **Phase/MVP:** P1, yes. **Req:** NFR-11, FR-TM-006. **Dep:** T-03. **Effort:** 2.0
  - **Description:** Build the layout, role-aware navigation, login page, logout, shared loading, empty, and error components, a banner for `OPS_TZ`, the `i18n/id.ts` catalog, and form field components with labels and error text.
  - **Outcome:** An accessible shell where screens can be added.
  - **Acceptance:** Login and logout work. Unauthenticated access redirects to login. Navigation hides actions the role cannot perform, while the server still enforces them. Every form control has a label. All shell controls work by keyboard with a visible focus. No string is hard-coded in components.
  - **Verify:** `npm test -- tests/ui/shell`. Manual keyboard walkthrough recorded in the task report.

- [ ] **T-14 UI: command center, canon, decisions, claims, team**
  - **Phase/MVP:** P1, yes. **Req:** FR-WS-008, FR-WS-002, FR-WS-003, FR-WS-005, FR-WS-006, FR-TM-005. **Dep:** T-07, T-08, T-05, T-06, T-13. **Effort:** 3.0
  - **Description:** Implement the Command center (widgets that exist in P1: pending approvals, open change requests, proposed roles, blocked and overdue tasks, open decisions, unverified claims on items in review, drift warning), Canon (grouped by scene, locked badge, versions, change requests), Decisions, Claims, and Team (including the responsibility view).
  - **Outcome:** P1 workspace screens.
  - **Acceptance:** Each widget links to a filtered list and has an empty state. Locked canon items show no edit control for anyone. Proposed roles are visibly labelled "proposed". Owner-only buttons are absent for other roles. Drift warning shows when the endpoint reports drift.
  - **Verify:** `npm test -- tests/ui/workspace`.

- [ ] **T-15 UI: content board and detail, tasks, assets**
  - **Phase/MVP:** P1, yes. **Req:** FR-CP-001, FR-CP-002, FR-CP-004, FR-CP-007, FR-CP-008, FR-CP-009, FR-CP-010, FR-PR-002, FR-PR-003, FR-PR-004. **Dep:** T-10, T-11, T-12, T-13. **Effort:** 5.0
  - **Description:** Content board by status with filters and quick idea capture. Content detail with tabs: Brief, Tasks, Assets, Claims, Checks and approval, History. The approval tab shows every gate with pass or fail and the reason, lint warnings with an acknowledge control, and the stale-approval notice. Tasks screens (mine, all, blocked, overdue). Assets registry.
  - **Outcome:** The P1 content and production screens.
  - **Acceptance:** The gates list matches `GET /content/{id}/gates`. An item with an unverified linked claim shows that gate as failed with the claim code. The debut item shows canon dialogue read-only. State is not shown by colour alone. Stale version errors prompt a reload. A user without `content.approve` sees no approve control.
  - **Verify:** `npm test -- tests/ui/content`. Manual walkthrough of the approval flow recorded in the report.

- [ ] **T-16 Seed data and bootstrap**
  - **Phase/MVP:** P1, yes. **Req:** FR-WS-001, FR-WS-002, FR-WS-004, FR-WS-006, FR-TM-001, FR-TM-003, FR-CP-001, FR-PR-003. **Dep:** T-05, T-06, T-08, T-10, T-11. **Effort:** 1.5
  - **Description:** Write the curated seed JSON in `apps/ops/seed/` (project, canon, guardrails, lint rules, 15 claims, project roles, Panji with a `proposed` recording-support assignment, `CI-0001`, the Raja Ampat AI asset) as described in `design.md` §14. Implement an idempotent `npm run seed` validated by zod. Store the canon source SHA-256.
  - **Outcome:** A fresh database with the project's starting state.
  - **Acceptance:** Running seed twice gives identical row counts. 15 claims are present, all `UNVERIFIED` except the Asia Tour claim `OUTDATED`. Every locked line from `requirements.md` §4 C-05 is present, `locked`, and matches the canon text exactly. The duration appears as an open item with both documented values and no choice. Panji has no login and a `proposed` assignment. `CI-0001` is the only debut item. No password or secret is in a seed file. Guardrails include C-19.
  - **Verify:** `npm test -- tests/seed`, which compares seeded locked text with the source markdown line by line.

- [ ] **T-17 Phase 1 integration tests**
  - **Phase/MVP:** P1, yes. **Req:** FR-TM-004, FR-CP-002, FR-CP-007, FR-CP-008, FR-WS-002, FR-WS-007. **Dep:** T-12, T-15, T-16. **Effort:** 1.5
  - **Description:** API-level scenario tests on a seeded database covering MVP acceptance steps 1 to 6 and 9 (`requirements.md` §9), plus UI smoke tests for login and the content approval screen.
  - **Outcome:** A regression suite for Phase 1.
  - **Acceptance:** The scenario passes end to end. Failure cases assert exact error codes: `ROLE_NOT_CONFIRMED`, `FORBIDDEN`, `GUARD_FAILED` (with the three expected gates), `LOCKED_CANON_ITEM`. The audit log contains an entry for every step.
  - **Verify:** `npm test -- tests/integration/phase1` and the standard commands.

## Phase 2 — Publishing Operations (MVP)

- [ ] **T-18 Publications: domain, migration 004, and API**
  - **Phase/MVP:** P2, yes. **Req:** FR-PB-001, FR-PB-002, FR-PB-003, FR-PB-004, FR-PB-007. **Dep:** T-04, T-10. **Effort:** 3.0
  - **Description:** Migration 004 publication table (and the other P2 tables, created empty). Implement publication create, update, and transition (`design.md` §6.2) including the manual `published` log, the readiness gates R-1 to R-3, the account warning, automatic item transitions to `scheduled` and `published`, and owner-only correction of a published record.
  - **Outcome:** Publication endpoints.
  - **Acceptance:** `ready` is refused unless the item is `approved` or `scheduled` and its stored hash equals the current hash. `published` needs a time (not more than 5 minutes in the future) and a poster, and cannot be reached from `planned`. An invalid platform and format pair is rejected. The item becomes `scheduled` when every non-skipped publication has a time, and `published` when all non-skipped publications are published. The code path contains no network call.
  - **Verify:** `npm test -- tests/publishing`, including a test that stubs outbound network and fails on any use.

- [ ] **T-19 Cadence targets and accounts**
  - **Phase/MVP:** P2, yes. **Req:** FR-PB-006, FR-PB-008, NFR-07. **Dep:** T-18. **Effort:** 1.5
  - **Description:** Implement platform targets (seeded `proposed` from [05]), the cadence calculation as a pure function (Monday to Sunday in Asia/Jakarta, counts of published and planned per platform and format), and accounts (handle and setup state only).
  - **Outcome:** Target and account endpoints, `cadence` data for the calendar.
  - **Acceptance:** A publication at 23:30 UTC on Sunday counts toward the following Monday in Jakarta time. Only the owner edits targets, and an edited target keeps `basis = proposed` until the owner marks it approved. Account requests with unknown fields (for example `password`) are rejected. No column stores credentials.
  - **Verify:** `npm test -- tests/publishing/cadence`.

- [ ] **T-20 Calendar, repurposing, and overdue**
  - **Phase/MVP:** P2, yes. **Req:** FR-PB-005, FR-PB-007, FR-PB-010, FR-CP-011. **Dep:** T-18, T-19. **Effort:** 2.0
  - **Description:** Implement `GET /calendar`, overdue computation on read, and the derivative list on the content detail (source and derived items).
  - **Outcome:** Calendar data covering planned, ready, published, and overdue publications with cadence.
  - **Acceptance:** A `planned` or `ready` publication in the past is overdue. A publication of an item that is not yet approved still appears, marked "waiting for approval". The source item lists its derived items. Date ranges are inclusive and use Asia/Jakarta days.
  - **Verify:** `npm test -- tests/publishing/calendar`.

- [ ] **T-21 30-day roadmap template import**
  - **Phase/MVP:** P2, yes. **Req:** FR-PB-009. **Dep:** T-12. **Effort:** 1.0
  - **Description:** Add the four-week roadmap from [05] as seed JSON and an owner-only `POST /templates/30-day-roadmap/import` that creates unassigned, undated tasks with a `roadmap:` tag in the description. It also imports the seven launch-checklist tasks from the engagement strategy (`requirements.md` FR-PB-009 AC2), tagged `launch:`.
  - **Outcome:** One-click import that is safe to repeat.
  - **Acceptance:** A second import creates nothing new. Tasks have no assignee and no date. The note that the schedule shifts if the main video is not ready is included. Non-owners get 403. The seven launch-checklist tasks are present with a `launch:` tag and are not duplicated on a second import.
  - **Verify:** `npm test -- tests/publishing/roadmap`.

- [ ] **T-22 UI: calendar, publications, settings**
  - **Phase/MVP:** P2, yes. **Req:** FR-PB-001, FR-PB-003, FR-PB-006, FR-PB-008, FR-PB-009, FR-CP-011, FR-WS-008. **Dep:** T-15, T-20, T-21. **Effort:** 3.0
  - **Description:** Calendar (week and month), Publications tab in content detail, publication dialogs (mark ready, log published with time and URL, log failure, skip), settings for targets, accounts, guardrails, lint rules, and roadmap import. Add the publication widgets to the Command center.
  - **Outcome:** P2 screens.
  - **Acceptance:** The "log published" dialog states that the system does not post and that a person posts first. Cadence versus target is shown with the `proposed` label. Overdue items are marked with text. The roadmap import button asks for confirmation.
  - **Verify:** `npm test -- tests/ui/publishing`. Manual walkthrough recorded.

- [ ] **T-23 Export and backup**
  - **Phase/MVP:** P2, yes. **Req:** NFR-12. **Dep:** T-18. **Effort:** 1.5
  - **Description:** Implement `npm run backup` (SQLite online backup to `data/backups/`), `npm run export` and `GET /export` (owner only, JSON of all project tables excluding password hashes, session tokens, and the audit `before_json` of credentials changes), and a documented restore procedure.
  - **Outcome:** Two ways to preserve data.
  - **Acceptance:** A backup file opens and passes `PRAGMA integrity_check`. The export contains no `password_hash` and no session data. Non-owners get 403 on export. Backup works while the app is running.
  - **Verify:** `npm test -- tests/platform/backup`, plus a manual restore into a scratch folder.

- [ ] **T-24 Security and access-control test pass**
  - **Phase/MVP:** P2, yes. **Req:** FR-TM-006, NFR-02, NFR-03, NFR-10, NFR-09. **Dep:** T-17, T-18, T-23. **Effort:** 2.0
  - **Description:** Add table-driven tests for every route and every role against the permission table, hostile input tests (SQL metacharacters, oversize bodies, wrong content type, bad origin), response header checks (CSP, `X-Content-Type-Options`, no framing), a no-outbound-network test for the whole suite, a log scan for secrets, a repository scan that fails on committed `.env*` (except `.env.example`) or `data/` files, and a list-endpoint benchmark with the seeded volumes in NFR-10 for content and publications.
  - **Outcome:** Evidence that access control and input handling hold.
  - **Acceptance:** Every route × role cell matches the matrix in `design.md` §9. Hostile inputs return 400 or 422 and never 500. Mutations without a matching `Origin` are rejected. List endpoints respond within 500 ms at the NFR-10 volume. No secret reaches logs.
  - **Verify:** `npm test -- tests/security` and the benchmark script output pasted in the report.

- [ ] **T-25 MVP acceptance and run guide**
  - **Phase/MVP:** P2, yes. **Req:** all P1 and P2 requirements, `requirements.md` §9. **Dep:** T-22, T-24. **Effort:** 1.5
  - **Description:** Write `apps/ops/README.md` (install, init-env, migrate, seed, seed:owner, run, backup, restore, configuration table). Implement the full MVP acceptance scenario (steps 1 to 10) as an API-level test and a documented manual UI checklist. Run it on a fresh database.
  - **Outcome:** A reproducible MVP and a recorded acceptance result.
  - **Acceptance:** All ten scenario steps pass. `npm run typecheck`, `lint`, `test`, and `build` pass. A new clone reaches a running app by following only the README. The report lists any requirement with no test.
  - **Verify:** `npm test -- tests/integration/mvp`, the README walkthrough on a clean checkout, and the manual checklist signed off by the owner (recorded in the report).

## Phase 3 — Community Operations (after MVP)

- [ ] **T-26 Interactions and escalation (migration 005)**
  - **Phase/MVP:** P3, no. **Req:** FR-CM-001, FR-CM-002, FR-CM-006, FR-CM-008, NFR-14. **Dep:** T-25. **Effort:** 2.5
  - **Description:** Migration 005. Implement interaction list, create, update, tags, transitions (`design.md` §6.5), default `needs_owner` for collaboration and media kinds, manual escalation, and `create-idea`.
  - **Outcome:** Interaction endpoints.
  - **Acceptance:** `collab_offer` and `media_request` default to `needs_owner` with a reason. Closing an escalated interaction requires the owner and a decision link or a note. `create-idea` creates a content `idea` linked back. There is no bulk-create, bulk-tag, or auto-reply endpoint. Only handles and entered text are stored.
  - **Verify:** `npm test -- tests/community/interactions`.

- [ ] **T-27 Reply drafts**
  - **Phase/MVP:** P3, no. **Req:** FR-CM-003, FR-CP-009. **Dep:** T-26. **Effort:** 2.0
  - **Description:** Implement reply drafts with lint on create and update, owner approval, `mark-sent` (records that a human sent it), and discard. Apply the delegation default from OQ-04 (owner only).
  - **Outcome:** Reply endpoints.
  - **Acceptance:** `mark-sent` before approval returns 409. Only the owner approves. Lint warnings are returned with the draft and never change its text. A scan test finds no code that sends a message or calls a platform. Marking sent moves the interaction to `answered`.
  - **Verify:** `npm test -- tests/community/replies`.

- [ ] **T-28 Reuse permissions and outreach**
  - **Phase/MVP:** P3, no. **Req:** FR-CM-004, FR-CM-005, FR-CP-002. **Dep:** T-26. **Effort:** 2.5
  - **Description:** Implement content permissions (request, grant with evidence, deny) and the outreach log. Feed `content_permission` into gate G-08 of the content domain module.
  - **Outcome:** Permission and outreach endpoints, and a working G-08.
  - **Acceptance:** An item with a `requested` or `denied` permission cannot be approved (gate G-08 failing with the permission code). Granting needs an evidence note and the owner. Outreach `target_kind` has no value for Speed or his team. Only the owner approves outreach. `sent_manually` requires approval first.
  - **Verify:** `npm test -- tests/community/permissions` and a regression run of `tests/content`.

- [ ] **T-29 UI: community**
  - **Phase/MVP:** P3, no. **Req:** FR-CM-001, FR-CM-002, FR-CM-003, FR-CM-004, FR-CM-005, FR-CM-006, FR-CM-007, FR-WS-008. **Dep:** T-27, T-28, T-22. **Effort:** 3.5
  - **Description:** Community inbox with filters and "needs attention" list, interaction detail (tags, reply drafts, approval status, create idea, request permission), outreach list, and the P3 Command center widgets (unhandled interactions, escalations).
  - **Outcome:** P3 screens.
  - **Acceptance:** The reply screen states that the system does not send. Escalated items are marked with text. No control exists for bulk actions. Owner-only controls are absent for other roles.
  - **Verify:** `npm test -- tests/ui/community`.

- [ ] **T-30 Phase 3 tests**
  - **Phase/MVP:** P3, no. **Req:** FR-CM-001 to FR-CM-008. **Dep:** T-29. **Effort:** 1.5
  - **Description:** Scenario test: log a collaboration offer, see it escalate, draft a reply, owner approves, a human marks it sent, and escalation closes with a decision. Extend the route × role matrix and the no-outbound-network test to the new routes.
  - **Outcome:** Phase 3 regression suite.
  - **Acceptance:** The scenario passes. The matrix covers all P3 routes. Standard commands pass.
  - **Verify:** `npm test -- tests/integration/phase3 tests/security`.

## Phase 4 — Analytics (after MVP)

- [ ] **T-31 Metrics, baseline, and KPI targets (migration 006)**
  - **Phase/MVP:** P4, no. **Req:** FR-AN-001, FR-AN-002, NFR-04. **Dep:** T-25. **Effort:** 2.0
  - **Description:** Migration 006. Implement metric snapshot create, update, list, overlap rejection, owner-set baseline per platform, and KPI targets that require a baseline.
  - **Outcome:** Metrics endpoints.
  - **Acceptance:** Omitted metrics are stored as null and returned as null. A negative value is rejected. A second snapshot overlapping the same publication's period returns 409. A KPI target for a platform with no baseline returns 409. Only the owner sets a baseline or target. `source` is always `manual`. The UI suggests the first full week with a published publication as the baseline (A-11), and the owner can choose another week.
  - **Verify:** `npm test -- tests/analytics/metrics`.

- [ ] **T-32 KPI calculation and weekly report**
  - **Phase/MVP:** P4, no. **Req:** FR-AN-003, FR-AN-004, FR-AN-005. **Dep:** T-31, T-26. **Effort:** 3.0
  - **Description:** Implement the KPI math and report assembly in `src/domain/analytics` per `design.md` §8, the services and endpoints (`/kpis`, `/reports`, generate, patch text fields, finalize, Markdown and CSV export), and the fixed report template with observations separate from hypotheses and experiments. Add the `review_notes_text` field (people-written weekly review notes).
  - **Outcome:** Computed KPIs and weekly reports.
  - **Acceptance:** Division by zero or a missing input yields null with the missing input named, never 0. Snapshots whose period crosses a week boundary are excluded and listed as partial coverage. A report for a week with no data says so and lists what to enter. Comparison deltas appear only when both periods have values. At most three experiments are accepted. The generated text contains none of a list of causal phrases (tested). A finalized report is read-only.
  - **Verify:** `npm test -- tests/domain/analytics tests/analytics/reports`, including hand-computed expected values for at least three weeks of fictional data.

- [ ] **T-33 UI: analytics**
  - **Phase/MVP:** P4, no. **Req:** FR-AN-001, FR-AN-002, FR-AN-003, FR-AN-004, FR-AN-005, FR-WS-008. **Dep:** T-32, T-22. **Effort:** 3.0
  - **Description:** Metrics entry per publication (every field optional, "not available" as default), baseline and target settings, KPI tables with coverage, weekly report view with the two labelled sections, and exports. A banner states that data is entered manually. The report view has a third section, "Weekly review notes".
  - **Outcome:** P4 screens.
  - **Acceptance:** Empty fields submit as null, not 0. Missing KPIs show "not available" and the missing input. Hypotheses and experiments are visibly distinct from computed observations. Only the owner can finalize a report.
  - **Verify:** `npm test -- tests/ui/analytics`.

- [ ] **T-34 Phase 4 tests and close-out**
  - **Phase/MVP:** P4, no. **Req:** FR-AN-001 to FR-AN-005, NFR-10. **Dep:** T-33, T-30. **Effort:** 1.5
  - **Description:** Scenario test: publish, enter metrics, set a baseline, generate and finalize a report. Extend the route × role matrix. Run the benchmark at NFR-10 volumes for all list endpoints. Add a script that checks every `FR-*` and `NFR-*` ID in `requirements.md` is referenced by at least one task and one test file, and write a short close-out note listing any gap.
  - **Outcome:** Full-suite regression and a traceability check.
  - **Acceptance:** All scenarios pass. Benchmarks meet NFR-10. The traceability script reports no uncovered requirement, or each gap is listed in the close-out note.
  - **Verify:** Standard commands, `npm run traceability`, benchmark output in the report.
