# Implementation Plan: DIKA × ISHOWSPEED Operations CMS

**Status:** T-00 to T-14 implemented. T-14 awaits owner acceptance.
**Spec:** `requirements.md`, `design.md`, `decisions.md` in this folder. Task IDs match `tasks.meta.json`.
**Scope:** Video debut production CMS. **Location of code:** `apps/ops/` (D-01).
**Previous plan:** saved as `tasks.old.md` (35 tasks). Its Phase 2 to 4 work is deferred, not deleted.

## Rules for the implementer

1. Preserve all valid work from T-00 to T-05. Do not rebuild authentication, database, API foundation, audit service, or team management.
2. Before a task, inspect the existing code and reuse working components.
3. One task at a time, in dependency order. **Stop after each task and wait for explicit owner approval before the next.**
4. Do not refactor unrelated modules. Do not implement features outside this plan. Never silently expand scope.
5. Add no dependency without a documented technical reason in `decisions.md` and owner approval.
6. Every task needs its acceptance criteria met and its focused verification run, with exact commands and results reported, plus the changed files.
7. If verification fails, investigate the specific failure and make at most two focused fix attempts. If it still fails, stop and report the exact blocker. Do not rewrite working code repeatedly.
8. Do not mark a task complete without reporting implementation and verification results.
9. Do not modify the Core, the Dashboard, `docs/api/`, the agent documentation, or the project canon.
10. Never add a platform integration, an automatic send or post, or a default password. Tests use no network and no credentials.
11. Domain rules live in `src/domain` (D-05). SQL lives in repositories only. Application services live in `src/services`.

**Standard verification commands** (from `apps/ops`): `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Revised MVP scope

**Included:** project dashboard, video/content workspace, creative brief, script and storyboard references, scene and production checklist, production task management, asset registry, review and approval, basic project activity history.

**Explicitly deferred (do not implement):** community management, audience interaction inbox, reply automation, analytics and KPI dashboard, advanced publishing calendar, social media integrations, automatic posting or messaging, AI video generation pipeline, automated video rendering, Docker container per video, multi-project organization, advanced workflow automation.

The application is an operations CMS, not a video editor or AI rendering platform.

**Definition of done:** Dika can log in, open the debut video workspace, manage its creative materials, track production tasks, register production assets, review revisions, and approve the video.

## Summary

| Task | Title | Priority | Effort |
|---|---|---|---|
| T-00 to T-05 | Complete (gate, scaffold, database, auth, API and audit, team) | Critical | done |
| T-06 | Minimal project workspace | Critical | Small |
| T-07 | Video content workspace | Critical | |
| T-08 | Creative workspace | Critical | |
| T-09 | Production task management | Critical | |
| T-10 | Asset registry | High | |
| T-11 | Review and approval | High | |
| T-12 | CMS user interface | Critical | |
| T-13 | Seed data and first video bootstrap | Critical | |
| T-14 | MVP integration and acceptance | Critical | |

**Dependencies:** T-06 (T-03, T-04) → T-07 → T-08, T-09, T-10 → T-11 → T-12 → T-13 → T-14.

## Complete — preserve

- [x] **T-00 Confirm Class A decisions**
  - **Dep:** none.
  - **Result:** D-01, D-02, D-17 accepted. OQ-05 (Indonesian UI), OQ-10 (this repository), OQ-12 (Panji stays `recording_support`, proposed) answered in `decisions.md`.

- [x] **T-01 Scaffold the ops application**
  - **Dep:** T-00.
  - **Result:** `apps/ops` with Next.js, TypeScript strict, Tailwind, ESLint, Vitest, typed config, logger, health endpoint, import-boundary rule.

- [x] **T-02 Database layer and migration 001**
  - **Dep:** T-01.
  - **Result:** `better-sqlite3` connection, migration runner, migration 001, in-memory test helper.

- [x] **T-03 Authentication, sessions, and permission policy**
  - **Dep:** T-02.
  - **Result:** scrypt login, hashed sessions, login limiter, permission table, `requirePermission`, `seed:owner`.

- [x] **T-04 API foundation and audit service**
  - **Dep:** T-02.
  - **Result:** error envelope, zod helpers, pagination, correlation IDs, `withTransaction` with audit, `row_version` check, audit-probe test.

- [x] **T-05 Team, project roles, and role assignments**
  - **Dep:** T-03, T-04.
  - **Result:** members, role catalogue, role assignments (owner confirms), responsibility endpoint.

## Revised MVP

- [x] **T-06 Minimal Project Workspace**
  - **Priority:** Critical. **Dep:** T-03, T-04. **Effort:** Small.
  - **Description:** Inspect and complete the existing (unfinished) workspace work, reusing anything valid. Implement only: project information, identity and description, project status, project owner, read-only project canon and guardrails, and a basic project overview endpoint. Do not build canon versioning, a change-request workflow, an advanced lint engine, or decision management.
  - **Acceptance:**
    - Project information can be viewed.
    - Owner can update editable project information.
    - Canon and guardrails are readable.
    - Locked creative content cannot be edited through the application.
    - Changes are recorded in the existing audit log.
  - **Verify:** Relevant workspace tests and the standard commands. Stop and report.

- [x] **T-07 Video Content Workspace**
  - **Priority:** Critical. **Dep:** T-06.
  - **Description:** A content item is one video or content production project. Fields: content ID, title, content type, description, creative brief, status, target platform, format, owner, created date, updated date. Statuses: `idea → planning → in_production → review → approved → published`. The owner can create, view, edit, and update status. Seed the first item **CI-0001 — Dika × IShowSpeed: Debut Video**. Approved dialogue and locked creative decisions stay read-only. No complicated approval gates, content derivation, or advanced content hashing unless an existing implementation already provides them and they are directly required.
  - **Acceptance:**
    - Owner can create a content item.
    - List and detail views work.
    - Status changes through valid transitions only.
    - The debut video is available as the initial content item.
    - Locked canon content is not editable.
  - **Verify:** Tests for create, read, update, and status transition flows. Stop and report.

- [x] **T-08 Creative Workspace**
  - **Priority:** Critical. **Dep:** T-07.
  - **Description:** Add to the content detail: creative brief, script, storyboard, scene breakdown, production notes, reference links. The debut video supports the existing six-scene structure. Distinguish approved content, draft content, proposed ideas, and reference materials. Do not generate new dialogue or rewrite approved script content.
  - **Acceptance:**
    - Creative information can be viewed and edited by authorized users.
    - Scene breakdowns can be organized and updated.
    - Approved creative text is protected.
    - References can be attached as URLs or text references.
    - Existing canon remains authoritative.
  - **Verify:** Tests for content editing and locked-content protection. Stop and report.

- [x] **T-09 Production Task Management**
  - **Priority:** Critical. **Dep:** T-07.
  - **Description:** Tasks per content item. Fields: task ID, title, description, content ID, assigned member, status, priority, due date, completion date. Statuses: `todo`, `in_progress`, `blocked`, `review`, `done`. Debut checklist template: (1) finalize script for Scenes 2 to 4, (2) verify Indonesia statistics, (3) complete storyboard, (4) prepare footage and AI visual list, (5) record voice-over, (6) select music and sound design, (7) record opening and ending, (8) edit video, (9) prepare English subtitles, (10) review final video. Generation is idempotent. Only confirmed team roles can receive assignments. Unassigned tasks are allowed. The responsibility endpoint from T-05 must start reading real tasks (replace the empty stand-in).
  - **Acceptance:**
    - Tasks can be created and updated.
    - Tasks can be assigned to eligible members.
    - Blocked tasks require a reason.
    - Completed tasks record completion time.
    - The debut checklist generates without duplicates when run twice.
    - Timeline data for the Gantt view: start date, due date, derived duration, status, milestone flag, and dependencies (owner request, 2026-12). No scheduling engine: dependencies are stored and shown, not enforced.
  - **Verify:** Tests for creation, assignment, status transitions, and checklist generation. Stop and report.

- [x] **T-10 Asset Registry**
  - **Priority:** High. **Dep:** T-07.
  - **Description:** Asset types: image, video, audio, AI-generated visual, document, external reference. Fields: asset ID, name, type, description, source URL or file location, AI-generated indicator, disclosure note when applicable, related content ID. Assets reference local paths or external URLs. No file upload service, cloud storage, or media processing.
  - **Acceptance:**
    - Assets can be registered and listed.
    - Assets can be linked to the debut video.
    - AI-generated assets require a disclosure note.
    - Asset references can be opened or copied.
    - Asset records are audited.
  - **Verify:** Tests for asset creation, listing, linking, and AI disclosure validation. Stop and report.

- [x] **T-11 Review and Approval**
  - **Priority:** High. **Dep:** T-08, T-09, T-10.
  - **Description:** Submit content for review, add review notes, request revisions, mark revisions completed, approve, record reviewer and approval timestamp. Only the owner approves final content. No multi-level approval engine.
  - **Acceptance:**
    - Content can enter review.
    - Reviewer notes are stored.
    - Revision requests are visible.
    - Only the owner can approve.
    - Approval history is preserved.
    - Editing approved content requires another review.
  - **Verify:** Tests for review, revision, approval, and permission rules. Stop and report.

- [x] **T-12 CMS User Interface**
  - **Priority:** Critical. **Dep:** T-06, T-07, T-08, T-09, T-10, T-11.
  - **Description:** Screens: login, project dashboard, content list, video detail workspace, creative workspace, production task board, asset registry, review and approval panel, team overview. Reuse the T-03 authentication and sessions; do not rebuild the login backend. Indonesian interface, simple navigation, responsive layout, clear production status, minimal clicks, no decorative charts.
  - **Acceptance:**
    - Owner can log in and log out.
    - Dashboard shows project and production status.
    - Owner can open the debut video workspace.
    - Creative information, tasks, assets, and review are accessible.
    - All important actions work.
    - Task board has a Kanban view and a lightweight Gantt view (CSS bars, no chart library) showing production timeline, parallel tasks, and milestones (owner request).
    - Unauthorized actions stay blocked by server-side permissions.
  - **Verify:** UI tests and a manual walkthrough of the complete debut-video workflow. Stop and report.

- [x] **T-13 Seed Data and First Video Bootstrap**
  - **Priority:** Critical. **Dep:** T-06 to T-12.
  - **Description:** Seed the DIKA × ISHOWSPEED project and identity, approved creative canon, guardrails, Dika as owner, Panji as proposed collaborator with no confirmed assignment, CI-0001 debut video, initial production checklist, existing approved creative decisions, and initial asset references where available. Do not invent missing creative details. Unverified claims stay unverified. No passwords or secrets in seed data.
  - **Acceptance:**
    - A fresh database can be initialized.
    - Seeding is idempotent.
    - The debut video exists.
    - Approved canon text matches the source.
    - Panji is not treated as a confirmed team member.
    - No passwords or secrets in seed data.
  - **Verify:** Run seed twice and compare resulting records. Stop and report.

- [x] **T-14 MVP Integration and Acceptance**
  - **Priority:** Critical. **Dep:** T-13.
  - **Description:** Verify the full first-video workflow: log in, open dashboard, open CI-0001, review brief, script and storyboard, create production tasks, register assets, update progress, submit for review, approve. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Fix only failures directly related to the MVP. No unrelated refactoring.
  - **Acceptance:**
    - The complete workflow works.
    - No critical permission issue remains.
    - No data is lost in normal operations.
    - Existing authentication and audit functionality still works.
    - A new developer can run the app using the documented instructions.
  - **Final output:** implementation summary, completed task list, test results, known limitations, local run instructions. Stop and wait for owner acceptance.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["**T-06 Minimal Project Workspace**"] },
    { "id": 1, "tasks": ["**T-07 Video Content Workspace**"] },
    { "id": 2, "tasks": ["**T-08 Creative Workspace**"] },
    { "id": 3, "tasks": ["**T-09 Production Task Management**"] },
    { "id": 4, "tasks": ["**T-10 Asset Registry**"] },
    { "id": 5, "tasks": ["**T-11 Review and Approval**"] },
    { "id": 6, "tasks": ["**T-12 CMS User Interface**"] },
    { "id": 7, "tasks": ["**T-13 Seed Data and First Video Bootstrap**"] },
    { "id": 8, "tasks": ["**T-14 MVP Integration and Acceptance**"] }
  ]
}
```

Waves are serialized on purpose: the plan requires one task at a time, with owner approval between tasks.
