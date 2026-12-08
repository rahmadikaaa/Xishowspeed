# Requirements: DIKA × ISHOWSPEED Operations (Spec m1-dika-ishowspeed-operations)

**Status:** Draft for owner review. Nothing here is implemented.
**Spec files:** `requirements.md` (this file), `design.md`, `decisions.md`, `tasks.md`, `tasks.meta.json`.
**Tags:** `CONFIRMED` (decided by Dika in a source document), `ASSUMPTION` (made here to avoid blocking, owner may override), `OPEN` (unresolved), `PROPOSED` (architect's suggestion). Source tags: `[ES]` engagement strategy file, `[05]` and `[06]` agent-docs knowledge files.
**Revision (strategy audit):** the engagement strategy file is now available. Section 1.1 records the audit. Changes: A-01 resolved, C-19, A-11, OQ-12, OQ-13 added, and FR-PB-009, FR-AN-002, FR-AN-004 amended. No new FR or NFR ID.

## 1. Sources and source gaps

| Source | Location | Used for |
|---|---|---|
| `PROJECT-DIKA-ISHOWSPEED.md` | `C:\Users\rahma\Downloads\` (not in the repository) | Creative canon, production collaboration, project rules, status. |
| `DIKA_ISHOWSPEED_ENGAGEMENT_STRATEGY(1).md` | `docs/DIKA-ISHOWSPEED-AGENT-DOCS/` (in the repository) | Platform strategy, pillars, engagement journey, team proposal, 30-day roadmap, KPIs, guardrails, launch checklist. Tag `[ES]`. |

**A-01 (RESOLVED):** The engagement strategy file was read in full and compared with this spec and with `knowledge/05-content-strategy.md` and `06-community-operations.md`. `knowledge/05` matches the strategy on platform roles, pillars, journey, roadmap, cadence, KPIs, and weekly review. The differences are in section 1.1.

### 1.1 Engagement strategy audit

| # | Strategy item (section) | Result | Action |
|---|---|---|---|
| 1 | Platform roles, pillars, audience journey, cadence, KPIs, 30-day roadmap (2, 3, 4, 6, 7) | Already covered (C-12, FR-PB-006, FR-AN-003, FR-PB-009). | None. |
| 2 | Guardrails (9) | All covered by C-08, C-09, C-13, C-14 except "no pressure for attention" and "no trend-chasing at the story's expense". | Added C-19. |
| 3 | Panji is a "Proposed Creative & Production Lead" (5). `knowledge/06` says recording support only and not to expand the role without a new decision. | **Conflict.** | Seed stays `recording_support`, `proposed` (A-07). Owner decides, OQ-12. No role is added to the catalogue. |
| 4 | Initial launch checklist, 7 items (10) | Not present as a unit. | Added to FR-PB-009 (second AC). |
| 5 | Weekly review questions on where new audiences came from and what drove profile visits (8) | The data model records no audience source. | Added manual review notes to FR-AN-004. |
| 6 | Baseline is "the first week of publishing" (7) | FR-AN-002 tied it to the first debut publication, but warm-up content publishes first. | FR-AN-002 amended, A-11, OQ-13. |
| 7 | Team roles: content and editing, community, distribution, analytics (5, 8) | Covered by the role catalogue (FR-TM-002) and `proposed` status (FR-TM-003). | None. |
| 8 | Highlights, collaborative posts, creator outreach (2, 4, 6) | Covered by the `highlight` format and the outreach log (FR-CM-005). | None. |
| 9 | Goals A and B are independent, and the project stays meaningful if Speed never responds (11) | Covered by C-03. | None. |

Supporting references (read, not changed): `docs/DIKA-ISHOWSPEED-AGENT-DOCS/` (knowledge and agent layers), `docs/00-PRODUCT-CHARTER.md`, `docs/FOUNDATION-REFERENCE.md`, `docs/api/API-CONTRACT.md` (error and identifier conventions), `docs/adr/ADR-0001`, `ADR-0002`.

## 2. Purpose and problems

**Purpose.** A lightweight operating system for the DIKA × ISHOWSPEED project. It keeps the project's decisions, people, content, production, publishing, community activity, and results in one place, and enforces the project's creative and integrity rules in the workflow.

**Problems it solves** (from the sources):
1. Project context and decisions live in chat, documents, and memory, so approved decisions can drift silently.
2. Many items are still unfinished (script for Scenes 2 to 4, storyboard, footage list, voice-over, music, schedule, distribution strategy, task split) and need tracking to completion.
3. Statistics and research claims are unverified and can slip into final content.
4. The debut video and supporting content must stay separate, and supporting content must not alter the debut's canon.
5. Roles are uncertain (Panji's role is proposed, friends are optional), so responsibility must be tracked without assuming commitments.
6. The project is community-building, so it needs a log of real interactions, approved replies, and permission to reuse audience content.
7. Success is not measured by views alone, so results need a set of defined KPIs with a baseline, and honest reporting when data is missing.

## 3. Stakeholders and responsibilities

| Stakeholder | Status | Responsibility in the system |
|---|---|---|
| **Dika** | CONFIRMED project owner | Owns vision, story, creative direction, identity, and all approvals. Final decision-maker. System role `owner`. |
| **Panji Galih Aksapra** | **Proposed** collaborator. Dika contacted him about production help; his commitment is not confirmed (source §5). | Potential production and recording support. Assigned work only after Dika confirms his role. System role (if given a login): `contributor`. |
| Friends / other helpers | Optional, unconfirmed | Possible help with editing, moderation, distribution, analytics, only if availability and role are agreed. Recorded as members with `proposed` roles. |
| Audience and community | External, voluntary | Appear only as logged interactions. Never contacted automatically. |
| IShowSpeed | External. **Not a system user and not a stakeholder.** | No contact, no promises about his response (see C-14). |
| Future AI agents (for example the Project Context & Decision Assistant) | PLANNED, out of MVP | May later read project data through the API with limited permissions. Never approve. |
| Implementing coding agent | Delivery | Implements this spec task by task. |

## 4. Confirmed decisions inherited (must be preserved)

| ID | Decision | Source |
|---|---|---|
| C-01 | Identity: "ONE NATION. ONE LANGUAGE. ONE DREAM." | Source §2 |
| C-02 | Dika is project owner and final decision-maker for story, identity, creative direction, and significant changes. | Source §1, §6 |
| C-03 | Two objectives: A. deliver a thank-you to Speed; B. build Dika's community from zero. Success is not only views, and a Speed response cannot be promised. | Source §8, [06] |
| C-04 | Debut video: vertical 9:16, Indonesian audio, English subtitles, cinematic documentary style, no corner cam, Dika full-screen only at opening and ending. | Source §4 |
| C-05 | Locked dialogue: Scene 1 ("Sama-sama, Speed!", "Gue Dika, gue dari Indonesia."), Scene 5 voice-over, Scene 6 four lines then a pause and fade to black, then the end card. | Source §3 |
| C-06 | Scene order is agreed and locked. | Source §3, §6 |
| C-07 | The repeated "Negara yang punya..." narration style in Scene 2 is intentional and must not be removed automatically. | Source §3 |
| C-08 | Raja Ampat visuals are AI-generated, symbolic, and aspirational. Never claim Dika visited. Do not add "gue sendiri belum pernah ke sini" without approval. | Source §3 |
| C-09 | No CTA (for example "Bantu gue sampai ke Speed") without Dika's approval. | Source §3, §6 |
| C-10 | Statistics in Scene 2 are drafts, not validated. | Source §3, §6 |
| C-11 | The debut video is not a generic tourism ad and Dika must not look like an influencer asking for popularity. | Source §6 |
| C-12 | Platform roles: TikTok discovery, Instagram relationship, YouTube home base. Five pillars: Gratitude, Indonesia, Dika, Community, The Dream. | [05] |
| C-13 | Supporting content must not change the debut video's message or approved dialogue. | [05] |
| C-14 | No fake accounts, bought comments or followers, spam, harassment, repeated unsolicited tagging or messaging of Speed. No claim that Speed knows Dika, and no promise of collaboration or response. | [06], task brief |
| C-15 | Agents and the system may draft. Sending or publishing anything externally needs Dika's approval. | [06], `agent/02` |
| C-16 | Permission is needed before reusing identifiable audience content. | [06] |
| C-17 | **Panji's role is proposed until Dika confirms it.** | Task brief, source §5 |
| C-18 | Always distinguish final decisions, drafts, ideas, and recommendations. | Source §6 |
| C-19 | Do not turn the thank-you message into pressure for attention, and do not sacrifice the story to follow a trend. | [ES] 9 |

## 5. Scope

### 5.1 In scope (seven areas, four phases)

| Area | Phase |
|---|---|
| 1. Project workspace (identity, canon registry, guardrails, decision log, claim register, audit trail) | P1 |
| 2. Team and responsibility management | P1 |
| 3. Content planning and management | P1 |
| 4. Content production pipeline | P1 |
| 5. Publishing and distribution tracking (manual logging) | P2 |
| 6. Community engagement tracking | P3 |
| 7. Performance analytics and reporting (manual metrics) | P4 |

**MVP** = Phase 1 and Phase 2. The MVP ends when one content item can go from idea through production tasks, owner approval, scheduling, and manual publication logging, with every guardrail enforced (see §9). Phases 3 and 4 are specified here but follow the MVP.

### 5.2 Out of scope

- Any social platform API integration, automatic posting, scheduling on a platform, or automated reading of metrics or comments (A-03).
- Sending messages, comments, or DMs. The system only stores drafts and logs what a human sent.
- Video editing, media generation, media hosting, or file upload (assets are referenced by path or URL).
- Contact with IShowSpeed or his team, and any feature targeting him.
- Buying ads, followers, comments, or services, and tracking such purchases.
- Real-time collaboration, mobile app, multi-project or multi-tenant use, public access.
- AI agent features inside the app (planned integration is described in `design.md` §3 only).
- Payments, budgeting, contracts.
- Changing the Agent Harness Core, the API Contract, the Dashboard, or the agent documentation.

## 6. Assumptions

| ID | Assumption | If wrong |
|---|---|---|
| A-01 | Resolved. The engagement strategy file is present and was audited (section 1.1). | None. |
| A-02 | The system is a **separate capability module** (`apps/ops`) outside the Harness Core and outside the read-only Dashboard. | Re-plan placement (D-01). |
| A-03 | Manual data entry is acceptable for the MVP. No platform API is available or authorized. | None needed, matches the brief. |
| A-04 | Single project, one owner, at most a handful of users, one machine, local-first. | Revisit auth and hosting (D-17). |
| A-05 | Time zone Asia/Jakarta (UTC+7) for display, UTC for storage. | Make the zone a setting (already designed). |
| A-06 | The UI language is Indonesian (labels), with English identifiers in code and API. | Message catalog is replaceable (D-12). |
| A-07 | Panji is seeded as a member with a **proposed** "Recording support" role and no login. `knowledge/06` says Dika asked him to help record, and the project source says his commitment is unconfirmed. This spec follows the stricter reading (C-17). | Owner confirms or declines in the app. The engagement strategy proposes "Creative & Production Lead" instead. The two documents conflict, so the owner decides (OQ-12). |
| A-08 | Rates are computed on views: share rate = shares ÷ views, comment rate = comments ÷ views. The documents name the KPIs but not the formulas. | Owner changes the denominator (OQ-07). |
| A-09 | Estimates in `tasks.md` are proposed effort in working days for one implementer. They are not approved. | Re-estimate. |
| A-10 | Weekly reporting week runs Monday to Sunday in Asia/Jakarta. | Setting. |
| A-11 | The baseline week is the first full week in which a platform has a published publication, as the strategy says ("first week of publishing"). It is not tied to the debut video. The owner marks the week and can change it. | Owner picks another week (OQ-13). |

## 7. Functional requirements

Priority: **M** = MVP (P1 or P2). **N** = after MVP (P3 or P4). Each requirement has acceptance criteria (AC) written as checkable statements.

### 7.1 Project workspace (WS) — P1

**FR-WS-001 (M) Project record.** One project record holds name, identity line, background, objectives A and B, success definition, and status. Seeded from C-01 to C-03. Only the owner can edit it.
- AC1: A fresh install shows the identity "ONE NATION. ONE LANGUAGE. ONE DREAM." and both objectives.
- AC2: A non-owner edit returns 403 and writes nothing.

**FR-WS-002 (M) Canon registry.** Canon items (dialogue lines, scene order, format rules, scene notes, guardrails-as-canon, open items) are stored with `status` (`confirmed`, `draft`, `open`, `proposed`), a `locked` flag, a source reference, and a version. Locked items cannot be edited directly by anyone, including the owner. A locked item changes only through an approved change request that records a reason, the old text, and the new text, and creates a new version.
- AC1: The seeded registry contains every locked line and rule in C-04 to C-09.
- AC2: A direct update to a locked item returns 409 `LOCKED_CANON_ITEM`.
- AC3: A contributor can file a change request. Only the owner can approve or reject it.
- AC4: Approving a request creates version n+1 and keeps version n readable.

**FR-WS-003 (M) Canon drift check.** The system stores the SHA-256 of the markdown canon it was seeded from and reports when the source file differs (D-09).
- AC: Changing the source hash in a test makes the Canon screen show a "source changed, review" warning. No canon item changes by itself.

**FR-WS-004 (M) Guardrails.** The non-negotiable rules (C-04 to C-19 and `agent/02` §6 to §8) are stored as guardrails with a code, text, and area (`all`, `debut`, `publishing`, `community`). They appear in the relevant approval checklists. Only the owner edits them.
- AC: The approval checklist of a content item lists every guardrail whose area matches.

**FR-WS-005 (M) Decision log.** Decisions have a code, domain, statement, status (`proposed`, `confirmed`, `rejected`, `superseded`), decider, date, rationale, and optional `supersedes`. Only the owner confirms, rejects, or supersedes. Contributors can propose.
- AC1: A contributor cannot create a `confirmed` decision.
- AC2: Confirming a decision that supersedes another marks the other `superseded` in the same transaction.

**FR-WS-006 (M) Claim register [04].** Claims (statistic, quote, event, schedule, interpretation) have an evidence status (`UNVERIFIED`, `CHECKING`, `VERIFIED`, `DISPUTED`, `OUTDATED`, `DO_NOT_USE`), source type and URL, published and event dates, checked date, evidence summary, limitations, and approved usage. `VERIFIED` requires source URL, checked date, and evidence summary, enforced by the database. Only the owner sets `VERIFIED`. The seeded register holds the 15 existing claims, all `UNVERIFIED` except the Asia Tour claim (`OUTDATED`).
- AC1: Setting `VERIFIED` without evidence fields fails at the database level.
- AC2: A contributor cannot set `VERIFIED`.
- AC3: Seeded count is 15 and the 285 million population claim is `UNVERIFIED`.

**FR-WS-007 (M) Audit log.** Every create, update, delete, and state transition records actor, time, action, entity, correlation ID, and before/after values. The log is append-only.
- AC: Updating or deleting an audit row fails at the database level. Every mutating endpoint writes at least one audit row (checked by a test over the endpoint list).

**FR-WS-008 (M) Command center (home).** The home screen shows: items waiting for owner approval, open change requests, proposed role assignments, blocked and overdue tasks, publications due in the next 7 days, open decisions, unverified claims linked to content in review, and drift warnings.
- AC: Each widget links to the filtered list and shows an explicit empty state.

### 7.2 Team and responsibility (TM) — P1

**FR-TM-001 (M) Members.** Members have a display name and a contact note. A member may have a login (`owner`, `contributor`, `viewer`) or none. The first member is the owner (Dika).
- AC: Panji exists after seeding with no login.

**FR-TM-002 (M) Project roles.** A catalogue of project roles (`project_owner`, `recording_support`, `editor`, `community_moderator`, `distribution`, `analytics`) with descriptions. The owner can add roles.

**FR-TM-003 (M) Role assignment with confirmation.** A member's project role has a status: `proposed`, `confirmed`, `declined`, `ended`. Only the owner changes status. New assignments start as `proposed`. The system never sets `confirmed` by itself.
- AC1: Seeded Panji assignment is `proposed` (C-17).
- AC2: Only the owner can confirm. Any other user gets 403.

**FR-TM-004 (M) Task assignment rule.** A task can be assigned only to a member who holds at least one `confirmed` role. Otherwise the request fails with 409 `ROLE_NOT_CONFIRMED`. A task can still carry a free-text "proposed helper" note.
- AC: Assigning a task to Panji while his role is `proposed` fails. After the owner confirms, the same request succeeds.

**FR-TM-005 (M) Responsibility view.** A screen shows each member, their roles with status (proposed roles visibly marked), and open tasks, and the tasks that have no confirmed owner.

**FR-TM-006 (M) Access roles.** Three system roles: `owner` (all actions), `contributor` (create and edit work items, no approvals), `viewer` (read only). Permissions are enforced server-side from one permission table. The full matrix is in `design.md` §9.
- AC: A table-driven test covers every endpoint and every role.

### 7.3 Content planning and management (CP) — P1

**FR-CP-001 (M) Content item.** Fields: code, title, type (`debut_video`, `video_clip`, `short`, `reel`, `story`, `post`, `behind_the_scenes`, `follow_up_video`), one pillar, objective, brief, hook, caption draft, CTA text, CTA status, `is_debut` flag, optional source item (repurposing), responsible member, due date, and status.
- AC: Exactly one item can have `is_debut = 1` (the first debut video), enforced by a unique partial index. Seeded as `CI-0001`.

**FR-CP-002 (M) Content lifecycle.** States: `idea`, `planned`, `in_production`, `in_review`, `approved`, `scheduled`, `published`, `archived`. Transitions and guards are defined in `design.md` §6.1. Invalid transitions return 409 `INVALID_STATE_TRANSITION`. Unmet guards return 409 `GUARD_FAILED` with the list of failed gates.

**FR-CP-003 (M) One pillar and platform plan [04 workflow WF-04].** Moving to `planned` requires title, one pillar, and objective. Platform plans are created as publication rows (see FR-PB-001).

**FR-CP-004 (M) Idea bank.** A quick-capture form creates an `idea` with title and optional note, so content ideas (including ideas from community themes) are not lost.

**FR-CP-005 (M) Debut canon protection.** For the debut item, canon dialogue is displayed read-only from the canon registry and cannot be edited in the content item. An item cannot be approved while a canon change request touching a scene it uses is `pending`.
- AC: The debut item's editable fields do not include dialogue. A pending change request blocks approval with a named gate.

**FR-CP-006 (M) Supporting content separation.** Approval of a non-debut item requires the owner-confirmed check "does not change the debut video's message, approved dialogue, or scene order" (C-13).

**FR-CP-007 (M) CTA rule.** A CTA text of any item has status `none`, `proposed`, `approved`, or `rejected`. Only the owner sets `approved`. An item with CTA text cannot pass approval unless the CTA is `approved`. For the debut item, CTA text must stay empty unless a confirmed decision of domain `cta` exists and the CTA is `approved`.
- AC1: Adding CTA text to `CI-0001` and requesting approval fails with a named gate.
- AC2: A contributor cannot set `approved`.

**FR-CP-008 (M) Claim gate.** An item can link claims. Approval requires each linked claim to be `VERIFIED`, or to have a non-empty `approved_usage` and a status other than `DO_NOT_USE`, `DISPUTED`, or `OUTDATED`. [04 rule: no UNVERIFIED claim in final voice-over or factual captions without a proper marker.]
- AC: Linking the 285 million claim to an item in review blocks approval until it is `VERIFIED` or has approved usage text.

**FR-CP-009 (M) Guardrail lint.** Text fields (brief, hook, caption, CTA, reply drafts) are checked against a configurable list of risky patterns (for example claims that Speed knows Dika, promises of response or collaboration, "sudah pernah ke Raja Ampat"). Matches are warnings. Approval records which warnings the owner acknowledged.
- AC: Saving "Speed pasti bakal balas" returns the content with a lint warning. The owner's approval stores the acknowledgement. The system never rewrites the text.

**FR-CP-010 (M) Approval record and invalidation.** The owner's approval stores the approver, time, and a hash of the approval-relevant fields. Editing those fields after approval returns the item to `in_review` and invalidates the approval. An item that already has a published publication cannot be edited. A new item must be created.
- AC: Edit after approval changes the status to `in_review` and the approval to stale.

**FR-CP-011 (M) Content calendar.** A week and month view of planned publications by platform and pillar, with the target cadence (FR-PB-006).

### 7.4 Content production pipeline (PR) — P1

**FR-PR-001 (M) Production steps.** Moving an item to `in_production` creates tasks from a template by type (for the debut: script, storyboard, visuals/footage list, voice-over, edit, subtitles, music and sound design, review). Steps are normal tasks with a `stage`. Templates are suggestions and can be edited.
- AC: The debut template contains the open items from the source (§7 "Still to be finalized").

**FR-PR-002 (M) Tasks.** Task fields: title, description, optional content item, stage, status (`todo`, `doing`, `blocked`, `done`, `cancelled`), blocked reason, assignee, due date, priority, and a proposed effort estimate labelled `proposed`. Blocking requires a reason.
- AC: Setting `blocked` without a reason fails with 422.

**FR-PR-003 (M) Asset registry.** Assets have name, kind, origin (`captured`, `ai_generated`, `stock`, `licensed`, `user_supplied`), a location reference (path or URL), licence note, `symbolic_visual` flag, and disclosure note. Files are not stored in the system. Origin `ai_generated` requires a disclosure note. Assets link to content items.
- AC: An `ai_generated` asset without a disclosure note fails at the database level.

**FR-PR-004 (M) AI-visual integrity.** If any linked asset is `ai_generated`, approval requires the owner-confirmed check "AI visuals are not presented as real experiences or visits" (C-08). The seeded Raja Ampat asset is `ai_generated`, `symbolic_visual`, with the disclosure from C-08.
- AC: An item with an AI asset cannot be approved without that check.

**FR-PR-005 (M) Review gate.** Moving `in_production` → `in_review` requires every non-review task of the item to be `done` or `cancelled`.

### 7.5 Publishing and distribution (PB) — P2

**FR-PB-001 (M) Publication plan.** A publication is a content item on one platform (`tiktok`, `instagram`, `youtube`) in one format. It has planned time, status (`planned`, `ready`, `published`, `skipped`, `failed`), post URL, actual time, who posted, and notes. One publication per (item, platform, format).

**FR-PB-002 (M) Readiness.** A publication becomes `ready` only when its content item is `approved` or `scheduled`, has a planned time, and the pre-publish checklist (design §6.2) has no failing gate.

**FR-PB-003 (M) Manual publish logging.** A human who posted outside the system records `published` with the actual time and, where one exists, the URL. The system never posts. The status `published` cannot be set from `planned` or `skipped` (it must pass `ready`).
- AC: There is no code path that calls a social platform.

**FR-PB-004 (M) Item completion.** The item becomes `scheduled` when it has at least one publication and all non-skipped publications have a planned time. It becomes `published` when all non-skipped publications are `published`.

**FR-PB-005 (M) Repurposing.** A derived item references its source item, and the source shows its derivatives. A derived item is a separate item with its own approval [05: adapt per platform].

**FR-PB-006 (M) Cadence tracking [05].** Platform targets (proposed defaults: TikTok 3 to 5 videos per week, Instagram Reels 3 to 4, Stories on 3 to 5 days, YouTube Shorts 2 to 3, one YouTube debut video) are stored as `proposed` and editable by the owner. The calendar shows actual versus target per week. Targets are guidance, not requirements.

**FR-PB-007 (M) Overdue detection.** A publication with `planned_at` in the past and a status of `planned` or `ready` is shown as overdue. This is computed when read.

**FR-PB-008 (M) Platform accounts.** Track platform, handle, and setup state (`not_created`, `created`, `profile_ready`). No passwords or tokens are stored.

**FR-PB-009 (M) 30-day roadmap template [05].** An owner action imports the four-week plan as unassigned tasks with status `proposed`-labelled titles and no dates. It can run once (idempotent).
- AC1: Running it twice creates no duplicates.
- AC2: The import also creates the seven launch-checklist tasks from [ES] 10 (account usernames and identity, consistent profiles and bios, confirm team and responsibilities, 30-day content bank, engagement monitoring template, relevant communities and creators list, publishing calendar), tagged `launch:`. They are unassigned, undated, and not duplicated by the week 1 tasks.

**FR-PB-010 (M) Launch dependency.** The 30-day template notes that the schedule shifts if the main video is not ready. The calendar must not hide a publication just because the debut item is not yet approved (the item shows as `blocked by approval`).

### 7.6 Community engagement (CM) — P3

**FR-CM-001 (N) Interaction log.** Manually logged comments, DMs, mentions, collaboration offers, media requests: platform, kind, optional publication, author handle (optional), text, received time, sentiment (manual), urgency, theme tags, `meaningful` flag, status (`new`, `triaged`, `reply_drafted`, `answered`, `escalated`, `ignored`, `closed`).

**FR-CM-002 (N) Escalation [06].** Interactions are flagged `needs_owner` when the kind is a collaboration or media offer, or when the entry mentions use of Dika's face, voice, or personal material, a reputational issue, or a conflict (manual flag plus kind-based default). Escalated items need an owner decision (link to a decision record or a note) to close.

**FR-CM-003 (N) Reply drafts.** Drafts have status `draft`, `approved`, `sent_manually`, `discarded`. Only the owner approves. A human who sent the reply outside the system records `sent_manually`. The system never sends. Drafts pass the guardrail lint.
- AC: There is no code path that sends a message.

**FR-CM-004 (N) Reuse permission [06].** Reusing identifiable audience content needs a permission record (`requested`, `granted`, `denied`) with an evidence note. A content item with a non-granted permission cannot be approved.

**FR-CM-005 (N) Outreach log.** Outreach to creators, communities, or media is recorded with a target, channel, purpose, a message draft, and status (`idea`, `drafted`, `approved`, `sent_manually`, `replied`, `closed`, `declined`). Only the owner approves. Target kind cannot be Speed or his team, because contact with him is out of scope.

**FR-CM-006 (N) Themes to ideas.** A logged interaction can create a content idea (FR-CP-004) with a link back to it.

**FR-CM-007 (N) Daily and weekly rhythm [06].** A "needs attention" list for unhandled interactions and a weekly summary of top themes, meaningful comments, and escalations.

**FR-CM-008 (N) Prohibited features.** The system provides no bulk messaging, bulk tagging, auto-reply, follower or comment purchase tracking, or fake-account support.

### 7.7 Performance analytics (AN) — P4

**FR-AN-001 (N) Manual metrics.** Snapshots are entered per publication for a period: views, reach, likes, comments, shares, saves, profile visits, follows gained, watch time, returning viewers. Every metric is optional. An unavailable metric is stored as null and is **never shown as zero**. Source is always `manual`.

**FR-AN-002 (N) Baseline [05][ES].** The baseline for a platform is a week marked by the owner. The system suggests the first full week in which that platform has a published publication (A-11). Numeric targets can be set only after a baseline exists, and are set by the owner.
- AC: Setting a KPI target for a platform with no baseline fails with 409.

**FR-AN-003 (N) KPI set [05].** Reach, share rate, comment rate, saves, profile visits, follower conversion (follows gained ÷ profile visits), returning viewers, meaningful comments (count of flagged interactions). A KPI with a missing input shows "not available" with the missing input named.

**FR-AN-004 (N) Weekly report.** A generated report for a week compares with the previous week and the baseline, lists missing metrics, names the top shared and top commented content, summarizes interaction themes, and keeps **observations** (computed) apart from **hypotheses** and **proposed experiments** (owner or contributor text, at most 3 experiments, labelled as hypotheses). It also has a "Weekly review notes" text section, written by people, for the review questions that computed data cannot answer (where new audiences came from, what drove profile visits and follows, what to stop or fix) [ES][06]. The report makes no causal claims and invents no numbers.
- AC: A report for a week with no metrics states that there is no data and lists what to enter.

**FR-AN-005 (N) Export.** Reports export as Markdown, and snapshots as CSV.

## 8. Non-functional requirements

| ID | Requirement | Verification |
|---|---|---|
| NFR-01 | **Local-first.** Runs on one machine with Node and a SQLite file. No cloud service, queue, cache server, or external API is required. | Fresh clone runs with `npm install`, migrate, seed, start. |
| NFR-02 | **Authentication and access control.** Password login for owner and contributors. Passwords hashed with scrypt, sessions in the database, server-side permission checks on every endpoint, default bind to 127.0.0.1, no default password. | Security tests T-24. |
| NFR-03 | **Input validation and injection safety.** Every request body and query is validated by schema. All SQL is parameterized. Output is escaped by the UI framework. | Tests with hostile inputs. |
| NFR-04 | **Integrity.** Foreign keys on, state transitions enforced in one domain module, multi-row changes in transactions, CHECK constraints for evidence and AI-disclosure rules. | Domain tests, schema tests. |
| NFR-05 | **Auditability.** FR-WS-007. | Audit test. |
| NFR-06 | **Concurrency.** Optimistic version check on content items and tasks. A stale write returns 409 `STALE_VERSION`. | Test. |
| NFR-07 | **Time.** UTC ISO 8601 in storage and API, Asia/Jakarta in the UI. | Tests. |
| NFR-08 | **Conventions.** UUID identifiers, error envelope with `correlation_id`, status codes as in the Harness API Contract §7 to §8, with 401 and 403 used. DTOs separate from persistence rows. | Contract tests. |
| NFR-09 | **Observability.** Structured JSON logs with correlation ID. No secrets, passwords, or session tokens in logs. | Log test. |
| NFR-10 | **Performance.** List endpoints respond in under 500 ms with 5,000 content, 20,000 interaction, and 50,000 snapshot rows on a typical laptop. | Seeded benchmark. |
| NFR-11 | **Accessibility.** Keyboard operation and labelled form fields on all screens, visible focus, text contrast per WCAG 2.1 AA. State is never conveyed by colour alone. | Component tests and a manual keyboard walkthrough. |
| NFR-12 | **Backup and export.** A command makes a consistent copy of the database. A JSON export contains all project data without password hashes or sessions. | T-23. |
| NFR-13 | **Testability.** Tests need no network, no real platform, and no credentials. Domain rules are testable without a database. | CI-style `npm test`. |
| NFR-14 | **Privacy.** Store only handles and text the owner chooses to log. No scraping. No contact details beyond a free-text note. | Review. |
| NFR-15 | **Maintainability.** TypeScript strict. Domain logic does not import the database, HTTP, or UI code. No dependency without a recorded rationale (`decisions.md`). | Lint, import-boundary test. |

## 9. MVP acceptance scenario (end to end)

The MVP is accepted when the following passes on a fresh database, through the UI and again through the API:

1. Seed runs. The home screen shows identity, the seeded canon, 15 claims (all unverified except one outdated), the Panji assignment as `proposed`, and `CI-0001`.
2. The owner logs in. A contributor account is created.
3. The contributor creates a supporting item `idea`, moves it to `planned` (pillar and objective set), and then to `in_production`. Tasks are generated.
4. The contributor tries to assign a task to Panji. It fails with `ROLE_NOT_CONFIRMED`. The owner confirms Panji's role. The assignment then succeeds.
5. The contributor completes the tasks and requests review. The item reaches `in_review`.
6. The contributor tries to approve. It fails with 403. The owner tries and fails with `GUARD_FAILED` listing: checklist not confirmed, linked claim unverified, CTA not approved. The owner resolves each gate (or removes the link and the CTA) and approves.
7. The contributor creates a publication for TikTok, sets a planned time, and marks it `ready`, then records it `published` with the actual time and URL. The item is `published`.
8. Editing the published item is refused.
9. On the debut item, adding CTA text and requesting approval fails. A direct edit of a locked canon line fails with `LOCKED_CANON_ITEM`.
10. The audit log shows every step. The backup and export commands succeed.

## 10. Phase map

| Phase | Name | Requirements | MVP |
|---|---|---|---|
| P1 | Operational Foundation | FR-WS-*, FR-TM-*, FR-CP-*, FR-PR-* | Yes |
| P2 | Publishing Operations | FR-PB-* | Yes |
| P3 | Community Operations | FR-CM-* | After MVP |
| P4 | Analytics | FR-AN-* | After MVP |

## 11. Open questions

| ID | Question | Default used until answered |
|---|---|---|
| OQ-01 | Resolved. The engagement strategy file was supplied and audited (section 1.1). | A-01 |
| OQ-02 | **Final debut duration.** The source says concept 2 to 2.5 minutes, and Panji was told about 3 minutes. The canon says 2 to 3 and not locked. | Stored as an open canon item. The system does not pick a value. |
| OQ-03 | Is Panji's role confirmed, and which role? Who else is available? | Proposed (C-17). |
| OQ-04 | May a trusted contributor approve routine reply drafts, or does the owner approve every one? | Owner only. |
| OQ-05 | UI language: Indonesian, English, or both? | **Answered 2026-12-06 by Dika, via user prompt in the Kiro session: Indonesian UI labels** (A-06). |
| OQ-06 | Will anyone besides Dika use it, and from which devices? Remote access needs HTTPS and a hosting decision. | One machine, localhost. |
| OQ-07 | Formulas for share rate and comment rate (denominator). | A-08. |
| OQ-08 | Does Dika want the app to become the decision store for the planned Project Context & Decision Assistant agent (Increment 6 in `agent/07`)? | Not decided. Decision table is designed to allow it. |
| OQ-09 | Which platform metrics can Dika actually export or read for each account? | Every metric optional. |
| OQ-10 | Location: `apps/ops` in this repository, or a separate repository? | **Answered 2026-12-06 by Dika, via user prompt in the Kiro session: this repository, `apps/ops`** (D-01). |
| OQ-11 | Which person records the debut canon changes that come from Dika's chat decisions? Does the owner enter them, or may a contributor draft them? | Contributor drafts a change request, owner approves. |
| OQ-12 | Panji's role: "Creative & Production Lead" ([ES] 5) or "Recording support" only (`knowledge/06`)? Which document is the later decision? | **Answered 2026-12-06 by Dika, via user prompt in the Kiro session: `recording_support`, status `proposed`, not Creative & Production Lead** (A-07). |
| OQ-13 | Baseline week: first week of any publishing (A-11) or first week after the debut? | A-11. |
