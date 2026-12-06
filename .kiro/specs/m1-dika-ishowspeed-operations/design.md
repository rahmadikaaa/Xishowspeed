# Design: DIKA × ISHOWSPEED Operations

**Status:** Draft for owner review. Describes what to build. Nothing is implemented.
**Inputs:** `requirements.md` (this folder). Decisions and trade-offs are in `decisions.md` (D-xx). Open items are in `requirements.md` §11.
**Tags:** `PROPOSED` unless stated. Facts about the existing repository are marked `EXISTING`.

## 1. Overview

A small web application, `apps/ops`, backed by one SQLite file. It tracks the project's decisions, team, content, production, publications, community activity, and metrics, and it **enforces the project rules in code**: locked canon, owner-only approvals, claim verification, CTA approval, AI-visual disclosure, confirmed-role assignment, and no automated external action.

It never posts, sends, or reads from any social platform. People do those things and log the result.

## 2. Architecture

### 2.1 Placement (D-01)

`apps/ops` is a project-specific **capability module**. It sits beside `apps/dashboard` and outside the Core.
- It does not import Core or Dashboard code. EXISTING rule: the Dashboard has no business logic and is read-only (ADR-0002). The Core does not exist yet.
- Harness guardrail 10 applies: capability modules stay outside the Core and integrate through stable contracts (here, an HTTP API).

### 2.2 Layers

```mermaid
flowchart TB
    subgraph Browser
      UI[UI pages - Next.js, Tailwind]
    end
    subgraph "apps/ops (one Node process)"
      RH[Route handlers /api/v1 - thin: authn, validate, call service]
      SC[Server components - reads via services]
      APP[Application services - use cases, transactions, audit]
      DOM[Domain - pure TS: state machines, gates, lint, hash, KPI math]
      REPO[Repositories - SQL, better-sqlite3]
      AUTH[Auth and permission policy]
      LOG[Structured logger]
    end
    DB[(SQLite file - WAL)]
    UI --> RH
    UI --> SC
    RH --> AUTH --> APP
    SC --> AUTH
    SC --> APP
    APP --> DOM
    APP --> REPO --> DB
    APP --> LOG
```

Rules:
1. **Domain** (`src/domain`) imports nothing from HTTP, Next.js, or the database. It holds transitions, gate evaluation, lint, content hashing, KPI math, and report assembly. It is tested without a database.
2. **Application services** (`src/app`) take an `Actor` (member id, system role, correlation id) and typed input. Each mutating use case runs in one SQLite transaction and writes the audit row in that same transaction.
3. **Repositories** (`src/infra/db`) hold SQL. No SQL elsewhere. All SQL is parameterized.
4. **Route handlers** validate input with zod, resolve the session, check the permission, call one service method, and map errors to the error envelope.
5. **UI** never touches repositories. Reads use services in server components. Mutations call the API.
6. Dependencies are injected at the boundary: services receive repositories, a clock, and an id generator, so tests use fakes. No global mutable state.

### 2.3 Modules

| Module | Responsibility | Phase |
|---|---|---|
| `workspace` | project record, canon, canon change requests, guardrails, lint rules, decisions, claims | P1 |
| `team` | members, project roles, role assignments, responsibility view | P1 |
| `auth` | login, sessions, permission policy | P1 |
| `content` | content items, lifecycle, checks, approvals, claim and asset links | P1 |
| `production` | tasks, step templates, assets | P1 |
| `publishing` | publications, calendar, cadence targets, accounts, roadmap template | P2 |
| `community` | interactions, replies, permissions, outreach | P3 |
| `analytics` | metric snapshots, baseline, KPI targets, KPI math, weekly reports | P4 |
| `platform` | audit, errors, logging, config, migrations, export, backup | P1 |

### 2.4 Repository layout

```text
apps/ops/
  package.json  tsconfig.json  next.config.mjs  vitest.config.ts  eslint.config.mjs
  .env.example                      # variable names only, no values
  seed/                             # curated JSON: canon, guardrails, claims, roles, targets, roadmap, lint rules
  scripts/                          # migrate, seed, seed-owner, backup, export, check-canon-drift
  src/
    domain/                         # pure TypeScript
      content/ (states.ts, gates.ts, hash.ts)  publication/  task/  team/  claims/  canon/
      lint/  analytics/ (kpi.ts, report.ts)  errors.ts
    app/                            # application services
    infra/
      db/ (connection.ts, migrate.ts, migrations/001_*.sql ..., repositories/*.ts)
      auth/ (password.ts, session.ts, permissions.ts, ratelimit.ts)
      config.ts  logger.ts  clock.ts  ids.ts
    app-router/ or app/             # Next.js: api/v1/**/route.ts and UI pages
    i18n/id.ts                      # Indonesian message catalog
  tests/ (domain/, services/, api/, ui/, security/)
```

### 2.5 Technology (summary, rationale in `decisions.md`)

Next.js (App Router) + TypeScript strict + Tailwind, `better-sqlite3`, `zod`, Vitest and Testing Library, ESLint. Same stack family as the existing Dashboard (EXISTING: Node >= 20.9, npm, Vitest, Testing Library, ESLint). No ORM, queue, cache server, chart library, or external service.

## 3. Relationship to the Agent Harness

| Topic | Design |
|---|---|
| Core | No dependency. No change to Core, API Contract, or Dashboard. |
| Conventions reused | UUID ids, UTC ISO 8601 timestamps, error envelope with `correlation_id`, status code meanings (API Contract §1, §7, §8), DTOs separate from rows, structured logs with correlation IDs, local-first. |
| Where it differs | The API Contract reserves 401/403 and has no login (D9). This app is a separate product with real users, so it uses them. |
| Agents (PLANNED, not MVP) | A future agent, for example the Project Context & Decision Assistant, could read canon, decisions, claims, and content status through this API using a dedicated `contributor`-level service account that cannot approve anything. Nothing in the MVP depends on it. |
| Decision store | `decision` is designed so it can serve the agent plan's "decision records" question (`agent/07` Increment 6). That is OPEN (OQ-08). |
| Canon source of truth | The markdown canon (`knowledge/02-creative-canon.md`) stays authoritative until the owner decides otherwise. The app imports it as seed data and flags drift by SHA-256 (D-09). It never writes the markdown. |
| Dashboard visibility | The Harness Dashboard does not show this module. Not required, and out of scope. |

## 4. Data model

### 4.1 Entity relationships

```mermaid
erDiagram
    PROJECT ||--o{ CANON_ITEM : "has (single project row)"
    MEMBER ||--o{ ROLE_ASSIGNMENT : holds
    PROJECT_ROLE ||--o{ ROLE_ASSIGNMENT : defines
    MEMBER ||--o{ TASK : "assigned (confirmed role only)"
    CANON_ITEM ||--o{ CANON_ITEM_VERSION : versions
    CANON_ITEM ||--o{ CANON_CHANGE_REQUEST : "change requests"
    DECISION ||--o| DECISION : supersedes
    CONTENT_ITEM ||--o{ TASK : "production steps"
    CONTENT_ITEM ||--o{ CONTENT_APPROVAL : approvals
    CONTENT_ITEM ||--o{ CONTENT_CHECK : "manual checks"
    CONTENT_ITEM }o--o{ CLAIM : "content_claim"
    CONTENT_ITEM }o--o{ ASSET : "content_asset"
    CONTENT_ITEM ||--o{ PUBLICATION : "platform plans"
    CONTENT_ITEM ||--o{ CONTENT_PERMISSION : "reuse permissions"
    CONTENT_ITEM ||--o| CONTENT_ITEM : "derived from"
    PUBLICATION ||--o{ METRIC_SNAPSHOT : metrics
    PUBLICATION ||--o{ INTERACTION : "comments on"
    INTERACTION ||--o{ REPLY_DRAFT : drafts
    INTERACTION ||--o{ INTERACTION_TAG : tags
    INTERACTION ||--o| CONTENT_PERMISSION : "permission for reuse"
    PLATFORM_TARGET ||--o{ PUBLICATION : "cadence for"
    BASELINE ||--o{ KPI_TARGET : "enables"
    MEMBER ||--o{ AUDIT_LOG : acts
```

### 4.2 Entities (purpose and key rules)

| Entity | Purpose | Key rules |
|---|---|---|
| `project` | The single project record | Singleton row (`id = 1`). Owner-edit only. |
| `member`, `session` | People and logins | One owner at most. Login fields are all set or all null. |
| `project_role`, `role_assignment` | Responsibilities and their confirmation status | Only the owner moves status. Unique active (member, role). |
| `canon_item`, `canon_item_version`, `canon_change_request` | Locked and open creative decisions | Locked body only changes with version +1 through an approved change request. |
| `guardrail`, `lint_rule` | Non-negotiable rules and risky-phrase warnings | Owner-edited. Lint rules are literal phrases, not regex (D-08). |
| `decision` | Decision log | Confirmed only by owner. |
| `claim` | Fact-check register | `VERIFIED` needs evidence (CHECK). |
| `content_item` | Planned, produced, and published work | One debut item. Hash-based approval. Optimistic `row_version`. |
| `content_check`, `content_approval` | Manual confirmations and approval history | Check rows are tied to the content hash. |
| `content_claim`, `content_asset`, `asset` | Links and asset registry | AI-origin assets need a disclosure. |
| `task` | Production and general work | `blocked` needs a reason. Assignee needs a confirmed role. |
| `publication`, `platform_target`, `account` | Platform plans, cadence guidance, account setup | Valid platform and format pairs (CHECK). `published` needs time and poster. |
| `interaction`, `interaction_tag`, `reply_draft`, `content_permission`, `outreach` | Community operations | Drafts never send. Outreach never targets Speed. |
| `metric_snapshot`, `baseline`, `kpi_target`, `weekly_report` | Analytics | Null means not available. Targets need a baseline. |
| `audit_log` | Append-only history | Update and delete blocked by triggers. |

## 5. Database schema (SQLite)

Conventions: ids are UUID text (except the singleton `project` row). Timestamps are UTC ISO 8601 text. Booleans are `INTEGER CHECK IN (0,1)`. Connection setup: `PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;`. Migrations are numbered `.sql` files applied in order and tracked with `PRAGMA user_version`. The groups below map to migration files.

### 5.1 Migration 001: foundation (P1)

```sql
CREATE TABLE project (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL, identity_line TEXT NOT NULL, background TEXT NOT NULL,
  objective_a TEXT NOT NULL, objective_b TEXT NOT NULL, success_definition TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'creative_development',
  canon_source_path TEXT, canon_source_sha256 TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE member (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  contact_note TEXT,
  username TEXT UNIQUE,
  password_hash TEXT,
  system_role TEXT CHECK (system_role IN ('owner','contributor','viewer')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK ((system_role IS NULL) = (username IS NULL) AND (username IS NULL) = (password_hash IS NULL))
);
CREATE UNIQUE INDEX ux_member_one_owner ON member(system_role) WHERE system_role = 'owner';

CREATE TABLE session (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES member(id),
  token_hash TEXT NOT NULL UNIQUE,            -- SHA-256 of the random cookie token
  created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT
);
CREATE INDEX ix_session_member ON session(member_id);

CREATE TABLE project_role (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL
);

CREATE TABLE role_assignment (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES member(id),
  project_role_id TEXT NOT NULL REFERENCES project_role(id),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','confirmed','declined','ended')),
  note TEXT,
  proposed_by TEXT NOT NULL REFERENCES member(id), proposed_at TEXT NOT NULL,
  decided_by TEXT REFERENCES member(id), decided_at TEXT,
  CHECK (status = 'proposed' OR (decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX ux_role_assignment_active ON role_assignment(member_id, project_role_id)
  WHERE status IN ('proposed','confirmed');

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY, at TEXT NOT NULL,
  actor_member_id TEXT REFERENCES member(id),
  action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
  correlation_id TEXT NOT NULL, before_json TEXT, after_json TEXT
);
CREATE INDEX ix_audit_entity ON audit_log(entity, entity_id, at);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'AUDIT_APPEND_ONLY'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'AUDIT_APPEND_ONLY'); END;
```

### 5.2 Migration 002: workspace (P1)

```sql
CREATE TABLE canon_item (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,                    -- e.g. 'scene1.dialogue.1'
  category TEXT NOT NULL CHECK (category IN ('dialogue','scene_order','format','scene_note','guardrail','open_item')),
  scene_no INTEGER CHECK (scene_no BETWEEN 1 AND 6),
  title TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('confirmed','draft','open','proposed')),
  locked INTEGER NOT NULL DEFAULT 0 CHECK (locked IN (0,1)),
  source_ref TEXT NOT NULL,                    -- e.g. 'knowledge/02-creative-canon.md#scene-6'
  position INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT REFERENCES member(id), updated_at TEXT NOT NULL,
  CHECK (locked = 0 OR status = 'confirmed')
);
CREATE TRIGGER canon_locked_body BEFORE UPDATE OF body ON canon_item
WHEN OLD.locked = 1 AND NEW.body <> OLD.body AND NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'LOCKED_CANON_ITEM'); END;

CREATE TABLE canon_item_version (
  canon_item_id TEXT NOT NULL REFERENCES canon_item(id), version INTEGER NOT NULL,
  body TEXT NOT NULL, status TEXT NOT NULL,
  changed_by TEXT REFERENCES member(id), changed_at TEXT NOT NULL, reason TEXT, change_request_id TEXT,
  PRIMARY KEY (canon_item_id, version)
);

CREATE TABLE canon_change_request (
  id TEXT PRIMARY KEY,
  canon_item_id TEXT NOT NULL REFERENCES canon_item(id),
  base_version INTEGER NOT NULL, proposed_body TEXT NOT NULL, reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','withdrawn')),
  requested_by TEXT NOT NULL REFERENCES member(id), requested_at TEXT NOT NULL,
  decided_by TEXT REFERENCES member(id), decided_at TEXT, decision_note TEXT,
  CHECK (length(trim(reason)) > 0)
);
CREATE INDEX ix_ccr_status ON canon_change_request(status);

CREATE TABLE decision (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL CHECK (domain IN ('creative','scope','team','content','cta','community','analytics','other')),
  title TEXT NOT NULL, statement TEXT NOT NULL, rationale TEXT,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','confirmed','rejected','superseded')),
  proposed_by TEXT NOT NULL REFERENCES member(id),
  decided_by TEXT REFERENCES member(id), decided_at TEXT,
  supersedes_id TEXT REFERENCES decision(id),
  created_at TEXT NOT NULL,
  CHECK (status IN ('proposed') OR (decided_by IS NOT NULL AND decided_at IS NOT NULL))
);

CREATE TABLE guardrail (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, text TEXT NOT NULL,
  area TEXT NOT NULL CHECK (area IN ('all','debut','publishing','community')),
  source_ref TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);

CREATE TABLE lint_rule (
  id TEXT PRIMARY KEY,
  phrase TEXT NOT NULL,                        -- literal, matched case-insensitively
  message TEXT NOT NULL,
  applies_to TEXT NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all','content','reply','outreach')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  CHECK (length(trim(phrase)) >= 3)
);

CREATE TABLE claim (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  claim_text TEXT NOT NULL,
  claim_type TEXT NOT NULL CHECK (claim_type IN ('statistic','quote','event','schedule','interpretation')),
  evidence_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (evidence_status IN ('UNVERIFIED','CHECKING','VERIFIED','DISPUTED','OUTDATED','DO_NOT_USE')),
  origin TEXT NOT NULL,
  source_type TEXT CHECK (source_type IN ('primary','secondary')),
  source_title TEXT, source_url TEXT, published_at TEXT, event_date TEXT, checked_at TEXT,
  evidence_summary TEXT, limitations TEXT, approved_usage TEXT,
  updated_by TEXT REFERENCES member(id), updated_at TEXT NOT NULL,
  CHECK (evidence_status <> 'VERIFIED' OR
         (source_url IS NOT NULL AND checked_at IS NOT NULL AND evidence_summary IS NOT NULL AND source_type IS NOT NULL))
);
```

### 5.3 Migration 003: content and production (P1)

```sql
CREATE TABLE content_item (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,            -- 'CI-0001'
  title TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN
    ('debut_video','video_clip','short','reel','story','post','behind_the_scenes','follow_up_video')),
  pillar TEXT CHECK (pillar IN ('gratitude','indonesia','dika','community','the_dream')),
  objective TEXT, brief TEXT, hook TEXT, caption_draft TEXT,
  cta_text TEXT,
  cta_status TEXT NOT NULL DEFAULT 'none' CHECK (cta_status IN ('none','proposed','approved','rejected')),
  is_debut INTEGER NOT NULL DEFAULT 0 CHECK (is_debut IN (0,1)),
  source_item_id TEXT REFERENCES content_item(id),
  responsible_member_id TEXT REFERENCES member(id),
  due_date TEXT,                                              -- YYYY-MM-DD
  status TEXT NOT NULL DEFAULT 'idea' CHECK (status IN
    ('idea','planned','in_production','in_review','approved','scheduled','published','archived')),
  status_changed_at TEXT NOT NULL,
  approved_hash TEXT, approved_by TEXT REFERENCES member(id), approved_at TEXT,
  row_version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (is_debut = 0 OR content_type = 'debut_video'),
  CHECK ((cta_text IS NULL OR length(trim(cta_text)) = 0) = (cta_status = 'none')),
  CHECK (status NOT IN ('approved','scheduled','published') OR approved_hash IS NOT NULL)
);
CREATE UNIQUE INDEX ux_content_one_debut ON content_item(is_debut) WHERE is_debut = 1;
CREATE INDEX ix_content_status ON content_item(status, pillar);
CREATE INDEX ix_content_source ON content_item(source_item_id);

CREATE TABLE content_check (
  content_item_id TEXT NOT NULL REFERENCES content_item(id),
  check_key TEXT NOT NULL CHECK (check_key IN
    ('canon_integrity','no_speed_promises','ai_visuals_not_misrepresented','tone_not_ad_not_begging')),
  confirmed_by TEXT NOT NULL REFERENCES member(id), confirmed_at TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  PRIMARY KEY (content_item_id, check_key)
);

CREATE TABLE content_approval (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_item(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved','changes_requested','invalidated')),
  content_hash TEXT NOT NULL,
  decided_by TEXT REFERENCES member(id), decided_at TEXT NOT NULL,
  note TEXT, acknowledged_lint_json TEXT NOT NULL DEFAULT '[]', gates_json TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX ix_approval_item ON content_approval(content_item_id, decided_at);

CREATE TABLE content_claim (
  content_item_id TEXT NOT NULL REFERENCES content_item(id),
  claim_id TEXT NOT NULL REFERENCES claim(id), usage_note TEXT,
  PRIMARY KEY (content_item_id, claim_id)
);

CREATE TABLE asset (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('footage','ai_visual','audio','music','subtitle','script','image','other')),
  origin TEXT NOT NULL CHECK (origin IN ('captured','ai_generated','stock','licensed','user_supplied')),
  location_ref TEXT, license_note TEXT,
  symbolic_visual INTEGER NOT NULL DEFAULT 0 CHECK (symbolic_visual IN (0,1)),
  disclosure_note TEXT,
  created_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (origin <> 'ai_generated' OR (disclosure_note IS NOT NULL AND length(trim(disclosure_note)) > 0))
);
CREATE TABLE content_asset (
  content_item_id TEXT NOT NULL REFERENCES content_item(id),
  asset_id TEXT NOT NULL REFERENCES asset(id), PRIMARY KEY (content_item_id, asset_id)
);

CREATE TABLE task (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,           -- 'TK-0001'
  title TEXT NOT NULL, description TEXT,
  content_item_id TEXT REFERENCES content_item(id),
  stage TEXT CHECK (stage IN ('script','storyboard','visuals','voiceover','edit','subtitles','music_sound','review','setup','other')),
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','doing','blocked','done','cancelled')),
  blocked_reason TEXT,
  assignee_member_id TEXT REFERENCES member(id),
  proposed_helper_note TEXT,
  due_date TEXT, priority INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
  effort_days REAL CHECK (effort_days IS NULL OR effort_days >= 0),
  effort_basis TEXT NOT NULL DEFAULT 'proposed' CHECK (effort_basis IN ('proposed','approved')),
  row_version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  completed_at TEXT,
  CHECK (status <> 'blocked' OR (blocked_reason IS NOT NULL AND length(trim(blocked_reason)) > 0)),
  CHECK (status <> 'done' OR completed_at IS NOT NULL)
);
CREATE INDEX ix_task_content ON task(content_item_id, status);
CREATE INDEX ix_task_assignee ON task(assignee_member_id, status);
```

The rule "assignee has a confirmed role" is enforced in the application service inside the same transaction (a SQLite trigger would duplicate the rule in two places). A service test covers it.

### 5.4 Migration 004: publishing (P2)

```sql
CREATE TABLE publication (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_item(id),
  platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','youtube')),
  format TEXT NOT NULL,
  planned_at TEXT,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','ready','published','skipped','failed')),
  published_at TEXT, post_url TEXT, posted_by TEXT REFERENCES member(id),
  failure_note TEXT, notes TEXT,
  created_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (content_item_id, platform, format),
  CHECK ((platform = 'tiktok'    AND format = 'video')
      OR (platform = 'instagram' AND format IN ('reel','story','post','highlight'))
      OR (platform = 'youtube'   AND format IN ('main_video','short','video'))),
  CHECK (status <> 'published' OR (published_at IS NOT NULL AND posted_by IS NOT NULL)),
  CHECK (status <> 'failed' OR (failure_note IS NOT NULL AND length(trim(failure_note)) > 0))
);
CREATE INDEX ix_pub_plan ON publication(planned_at, status);
CREATE INDEX ix_pub_platform ON publication(platform, status);

CREATE TABLE platform_target (
  platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','youtube')),
  format TEXT NOT NULL, unit TEXT NOT NULL CHECK (unit IN ('posts','days')),
  min_per_week INTEGER NOT NULL CHECK (min_per_week >= 0), max_per_week INTEGER NOT NULL CHECK (max_per_week >= min_per_week),
  basis TEXT NOT NULL DEFAULT 'proposed' CHECK (basis IN ('proposed','approved')),
  approved_by TEXT REFERENCES member(id), approved_at TEXT,
  PRIMARY KEY (platform, format)
);

CREATE TABLE account (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','youtube')),
  handle TEXT NOT NULL,
  setup_state TEXT NOT NULL DEFAULT 'not_created' CHECK (setup_state IN ('not_created','created','profile_ready')),
  note TEXT, updated_at TEXT NOT NULL,
  UNIQUE (platform, handle)
);
```

### 5.5 Migration 005: community (P3)

```sql
CREATE TABLE interaction (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok','instagram','youtube','other')),
  kind TEXT NOT NULL CHECK (kind IN ('comment','dm','mention','collab_offer','media_request','other')),
  publication_id TEXT REFERENCES publication(id),
  author_handle TEXT, body TEXT NOT NULL, received_at TEXT NOT NULL,
  sentiment TEXT CHECK (sentiment IN ('positive','neutral','negative','unclear')),
  urgency TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('low','normal','high')),
  meaningful INTEGER NOT NULL DEFAULT 0 CHECK (meaningful IN (0,1)),
  needs_owner INTEGER NOT NULL DEFAULT 0 CHECK (needs_owner IN (0,1)),
  escalation_reason TEXT,
  escalation_decision_id TEXT REFERENCES decision(id),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','triaged','reply_drafted','answered','escalated','ignored','closed')),
  logged_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (needs_owner = 0 OR (escalation_reason IS NOT NULL AND length(trim(escalation_reason)) > 0))
);
CREATE INDEX ix_interaction_status ON interaction(status, received_at);
CREATE TABLE interaction_tag (
  interaction_id TEXT NOT NULL REFERENCES interaction(id), tag TEXT NOT NULL,
  PRIMARY KEY (interaction_id, tag)
);

CREATE TABLE reply_draft (
  id TEXT PRIMARY KEY, interaction_id TEXT NOT NULL REFERENCES interaction(id),
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','sent_manually','discarded')),
  drafted_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL,
  approved_by TEXT REFERENCES member(id), approved_at TEXT,
  sent_by TEXT REFERENCES member(id), sent_at TEXT, note TEXT,
  CHECK (status NOT IN ('approved','sent_manually') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)),
  CHECK (status <> 'sent_manually' OR (sent_by IS NOT NULL AND sent_at IS NOT NULL))
);

CREATE TABLE content_permission (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_item(id),
  interaction_id TEXT REFERENCES interaction(id),
  subject_description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','granted','denied')),
  evidence_note TEXT,
  requested_by TEXT NOT NULL REFERENCES member(id), requested_at TEXT NOT NULL,
  decided_by TEXT REFERENCES member(id), decided_at TEXT,
  CHECK (status <> 'granted' OR (evidence_note IS NOT NULL AND length(trim(evidence_note)) > 0))
);

CREATE TABLE outreach (
  id TEXT PRIMARY KEY, target_name TEXT NOT NULL,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('creator','community','media','other')),
  channel TEXT, purpose TEXT NOT NULL, message_draft TEXT,
  status TEXT NOT NULL DEFAULT 'idea' CHECK (status IN ('idea','drafted','approved','sent_manually','replied','closed','declined')),
  approved_by TEXT REFERENCES member(id), approved_at TEXT,
  sent_by TEXT REFERENCES member(id), sent_at TEXT, notes TEXT,
  created_by TEXT NOT NULL REFERENCES member(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (status NOT IN ('approved','sent_manually','replied') OR approved_by IS NOT NULL)
);
```

### 5.6 Migration 006: analytics (P4)

```sql
CREATE TABLE metric_snapshot (
  id TEXT PRIMARY KEY,
  publication_id TEXT NOT NULL REFERENCES publication(id),
  period_start TEXT NOT NULL, period_end TEXT NOT NULL,      -- YYYY-MM-DD, inclusive, Asia/Jakarta
  views INTEGER, reach INTEGER, likes INTEGER, comments INTEGER, shares INTEGER, saves INTEGER,
  profile_visits INTEGER, follows_gained INTEGER, watch_time_seconds INTEGER, returning_viewers INTEGER,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source = 'manual'),
  note TEXT, entered_by TEXT NOT NULL REFERENCES member(id), entered_at TEXT NOT NULL,
  CHECK (period_end >= period_start),
  CHECK (COALESCE(views,0) >= 0 AND COALESCE(reach,0) >= 0 AND COALESCE(likes,0) >= 0
     AND COALESCE(comments,0) >= 0 AND COALESCE(shares,0) >= 0 AND COALESCE(saves,0) >= 0
     AND COALESCE(profile_visits,0) >= 0 AND COALESCE(follows_gained,0) >= 0
     AND COALESCE(watch_time_seconds,0) >= 0 AND COALESCE(returning_viewers,0) >= 0)
);
CREATE INDEX ix_metric_pub ON metric_snapshot(publication_id, period_start);

CREATE TABLE baseline (
  platform TEXT PRIMARY KEY CHECK (platform IN ('tiktok','instagram','youtube')),
  week_start TEXT NOT NULL, set_by TEXT NOT NULL REFERENCES member(id), set_at TEXT NOT NULL
);
CREATE TABLE kpi_target (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL REFERENCES baseline(platform),     -- a target needs a baseline
  kpi TEXT NOT NULL CHECK (kpi IN ('reach','share_rate','comment_rate','saves','profile_visits','follower_conversion','returning_viewers','meaningful_comments')),
  target_value REAL NOT NULL CHECK (target_value >= 0),
  set_by TEXT NOT NULL REFERENCES member(id), set_at TEXT NOT NULL, note TEXT,
  UNIQUE (platform, kpi)
);
CREATE TABLE weekly_report (
  id TEXT PRIMARY KEY, week_start TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','final')),
  generated_at TEXT NOT NULL, generated_by TEXT NOT NULL REFERENCES member(id),
  data_json TEXT NOT NULL,                                   -- computed observations only
  hypotheses_text TEXT, experiments_text TEXT, owner_note TEXT, finalized_at TEXT
);
```

## 6. Workflows and state transitions

All transitions live in `src/domain/*/states.ts` as a table `{from, to, allowedRoles, guards[]}`. Services call `canTransition()` and never set a status directly. An invalid pair returns 409 `INVALID_STATE_TRANSITION`. An unmet guard returns 409 `GUARD_FAILED` with the failed gates.

### 6.1 Content item

```mermaid
stateDiagram-v2
    [*] --> idea
    idea --> planned: G-01
    planned --> in_production: G-02
    in_production --> in_review: G-03
    in_review --> approved: owner + G-04..G-10
    in_review --> in_production: owner requests changes
    approved --> scheduled: G-11
    approved --> in_review: edit or revoke (approval invalidated)
    scheduled --> in_review: edit or revoke (approval invalidated)
    scheduled --> published: all non-skipped publications published
    idea --> archived
    planned --> archived
    in_production --> archived
    in_review --> archived
    approved --> archived
    scheduled --> archived
    published --> archived
    archived --> [*]
```

| Transition | Who | Gate |
|---|---|---|
| `idea → planned` | contributor, owner | **G-01** title, pillar, objective present. |
| `planned → in_production` | contributor, owner | **G-02** responsible member set. Generates tasks (FR-PR-001). |
| `in_production → in_review` | contributor, owner | **G-03** every task of the item except `review` stage is `done` or `cancelled`. |
| `in_review → approved` | **owner only** | **G-04** checks, **G-05** claims, **G-06** CTA, **G-07** no pending canon change (debut), **G-08** permissions, **G-09** lint acknowledged. Stores `approved_hash`. |
| `in_review → in_production` | owner | none (note required). Writes `changes_requested`. |
| `approved or scheduled → in_review` | system (on edit of hashed fields) or owner | none. Writes `invalidated`. Clears `approved_hash`. |
| `approved → scheduled` | contributor, owner | **G-11** at least one publication, and every non-skipped publication has `planned_at`. |
| `scheduled → published` | system | Fired by the last publication reaching `published`. |
| any → `archived` | owner, contributor | If a publication is `published`, only the owner. Archived is terminal. To reuse, derive a new item. |

**Gate catalogue**

| Gate | Condition |
|---|---|
| G-01 | `title`, `pillar`, `objective` not empty. |
| G-02 | `responsible_member_id` set and the member is active. |
| G-03 | No task with `stage <> 'review'` in `todo`, `doing`, or `blocked`. |
| G-04 | `content_check` rows exist, hold the current content hash, and cover: `canon_integrity`, `no_speed_promises`; plus `ai_visuals_not_misrepresented` if any linked asset has origin `ai_generated`; plus `tone_not_ad_not_begging` if `is_debut`. Only the owner can confirm a check. The label of `canon_integrity` depends on the item: for the debut it reads "Script and edit match the locked canon lines and scene order"; for any other item it reads "Does not change the debut video's message, approved dialogue, or scene order". |
| G-05 | Each linked claim is `VERIFIED`, or has non-empty `approved_usage` and a status other than `DO_NOT_USE`, `DISPUTED`, `OUTDATED`. |
| G-06 | `cta_status = 'none'`, or `cta_status = 'approved'`. If `is_debut` and CTA text is present: also a `confirmed` decision with domain `cta` exists. |
| G-07 | If `is_debut`: no `canon_change_request` in `pending`. |
| G-08 | No `content_permission` for the item with status `requested` or `denied`. |
| G-09 | The set of current lint warnings is a subset of the `acknowledged_lint_rule_ids` sent in the approval request. |
| G-10 | Actor is the owner (authorization, evaluated first). |
| G-11 | At least one non-skipped publication; each has `planned_at`; stored `approved_hash` equals the current hash. |

**Content hash.** SHA-256 over a canonical JSON of: title, content_type, pillar, objective, brief, hook, caption_draft, cta_text, cta_status, is_debut, sorted linked claim ids, sorted linked asset ids. Editing any of these on an `approved` or `scheduled` item moves it to `in_review` in the same transaction, deletes the item's `content_check` rows, and writes an `invalidated` approval row. Editing fields outside the hash (due date, responsible member) does not.

**Debut item.** `CI-0001` is seeded with type `debut_video`, `is_debut = 1`, status `in_production`. Its dialogue comes from the canon registry and is not a content field.

### 6.2 Publication

```mermaid
stateDiagram-v2
    [*] --> planned
    planned --> ready: R-1..R-4
    ready --> planned: reschedule
    ready --> published: human logs actual post
    ready --> failed: human logs failure
    failed --> ready: retry
    planned --> skipped
    ready --> skipped
    failed --> skipped
    published --> [*]
    skipped --> [*]
```

| Gate | Condition |
|---|---|
| R-1 | Item status is `approved` or `scheduled` and the stored hash equals the current hash. |
| R-2 | `planned_at` set. |
| R-3 | Platform and format valid (CHECK). |
| R-4 | Account for the platform is not `not_created` (warning, not blocking, because the owner may post from an account tracked elsewhere). |
| Log published | Requires `published_at` (not in the future by more than 5 minutes) and a poster. `post_url` is optional (stories have none). Sets `posted_by` from the request or the actor. |

`published` is final. A mistaken entry is corrected by an owner edit of time or URL, which is audited. Status cannot go back.

### 6.3 Task

`todo → doing → done`, `doing → blocked` (reason required), `blocked → doing|todo`, any not-done → `cancelled`, `done → doing` (reopen, clears `completed_at`). Assigning needs a confirmed role (G-T1). Any user with `task.write` can transition tasks.

### 6.4 Role assignment

`(new) → proposed` (owner or contributor), `proposed → confirmed | declined` (owner only), `confirmed → ended` (owner only), `declined → proposed` (owner, re-proposal creates a new row). Tasks already assigned to a member whose last confirmed role ends are flagged on the home screen (not auto-unassigned).

### 6.5 Other lifecycles

| Entity | Transitions | Who |
|---|---|---|
| Canon change request | `pending → approved | rejected` (owner), `pending → withdrawn` (requester). Approve: write version n+1, update `canon_item.body`, increment `version`, record reason. | owner / requester |
| Decision | `proposed → confirmed | rejected` (owner). Confirming with `supersedes_id` sets the other to `superseded`. | owner |
| Claim | `UNVERIFIED → CHECKING` (contributor+), `CHECKING → VERIFIED` (owner, with evidence), `→ DISPUTED | OUTDATED | DO_NOT_USE` (owner, contributor may propose), `VERIFIED → OUTDATED | DISPUTED` (owner). | see left |
| Interaction | `new → triaged → reply_drafted → answered`, `triaged → escalated → closed` (needs decision or note), `new|triaged → ignored → closed`. | contributor+, owner closes escalations |
| Reply draft | `draft → approved` (owner), `approved → sent_manually` (human who sent), `draft|approved → discarded`. | as left |
| Content permission | `requested → granted | denied` (owner), evidence note required to grant. | owner |
| Outreach | `idea → drafted → approved` (owner) `→ sent_manually → replied | closed | declined`. | as left |
| Weekly report | `draft → final` (owner). Final reports are read-only. | owner |

### 6.6 End-to-end flow (MVP)

```mermaid
sequenceDiagram
    actor C as Contributor
    actor O as Owner (Dika)
    participant S as Ops app
    C->>S: create item (idea), plan, move to in_production
    S-->>C: tasks generated
    C->>S: assign task to Panji
    S-->>C: 409 ROLE_NOT_CONFIRMED
    O->>S: confirm Panji role
    C->>S: assign, complete tasks, move to in_review
    O->>S: GET /content/{id}/gates
    S-->>O: failed: claim unverified, CTA not approved, checks missing
    O->>S: confirm checks, resolve claim and CTA
    O->>S: POST /content/{id}/approve (acknowledged lint ids)
    S-->>O: approved, hash stored
    C->>S: create publication, planned_at, mark ready
    C->>S: post manually outside the system
    C->>S: log published (time, URL)
    S-->>C: item status published, audit written
```

## 7. API specification

Base path `/api/v1`. JSON only. Identifiers are UUIDs. Timestamps are UTC ISO 8601. Lists accept `limit` (default 50, max 200) and `offset`, and return `{ "items": [], "total": 0 }`. Mutations on content items and tasks take `expected_version` (the `row_version` read earlier) and return 409 `STALE_VERSION` if it differs. Authentication is a session cookie. State-changing requests need `Content-Type: application/json` and a same-origin `Origin` header, otherwise 400.

**Error envelope** (matches API Contract §8, with an optional `details`):
```json
{ "error": { "code": "GUARD_FAILED", "message": "Content item cannot be approved.", "correlation_id": "uuid",
             "details": { "gates": [ { "id": "G-05", "passed": false, "reason": "Claim CL-001 is UNVERIFIED" } ] } } }
```

| HTTP | Code | Used for |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Malformed JSON, wrong content type, bad origin |
| 401 | `UNAUTHENTICATED` | No or expired session |
| 403 | `FORBIDDEN` | Role lacks the permission |
| 404 | `NOT_FOUND` | Missing resource |
| 409 | `INVALID_STATE_TRANSITION`, `GUARD_FAILED`, `LOCKED_CANON_ITEM`, `ROLE_NOT_CONFIRMED`, `STALE_VERSION`, `CONFLICT` | State and rule conflicts |
| 422 | `VALIDATION_ERROR` | Schema or semantic validation |
| 429 | `RATE_LIMITED` | Too many failed logins |
| 500 | `INTERNAL_ERROR` | Unexpected. No stack traces or secrets in the message. |

### 7.1 Endpoints

Permission codes are defined in §9. Phase in brackets.

**Auth and health**

| Method and path | Permission | Notes |
|---|---|---|
| `POST /auth/login` | public | Body `{username, password}`. Sets cookie. 429 after 5 failures per username and IP in 15 minutes. |
| `POST /auth/logout` | any | Revokes the session. |
| `GET /auth/me` | any | `{member, system_role, permissions[]}`. |
| `GET /health` | public | `{status, version, schema_version}`. |

**Workspace [P1]**

| Method and path | Permission | Notes |
|---|---|---|
| `GET /project`, `PATCH /project` | `read`, `project.write` | |
| `GET /canon`, `GET /canon/{id}`, `GET /canon/{id}/versions` | `read` | Filters `category`, `scene_no`, `status`. |
| `PATCH /canon/{id}` | `canon.write` (owner) | Only unlocked items. Locked returns 409 `LOCKED_CANON_ITEM`. |
| `POST /canon/{id}/change-requests` | `canon.request` | Body `{proposed_body, reason}`. |
| `GET /canon-change-requests` | `read` | Filter `status`. |
| `POST /canon-change-requests/{id}/approve` and `/reject` | `canon.decide` (owner) | Approve is one transaction. Body `{note}`. |
| `POST /canon-change-requests/{id}/withdraw` | requester | |
| `GET /canon/drift` | `read` | `{source_path, stored_sha256, current_sha256, drifted}`. |
| `GET /guardrails`, `PATCH /guardrails/{id}` | `read`, `guardrail.write` | |
| `GET/POST /lint-rules`, `PATCH /lint-rules/{id}` | `read`, `guardrail.write` | |
| `GET/POST /decisions`, `GET /decisions/{id}` | `read`, `decision.propose` | New decisions start `proposed`. |
| `POST /decisions/{id}/confirm` | `decision.decide` | Body `{supersedes_id?}`. |
| `POST /decisions/{id}/reject` | `decision.decide` | |
| `GET/POST /claims`, `GET/PATCH /claims/{id}` | `read`, `claim.write` | |
| `POST /claims/{id}/status` | `claim.write`, `claim.verify` for `VERIFIED` and terminal statuses | Body `{status, source_*, evidence_summary, limitations, approved_usage}`. |
| `GET /audit` | `audit.read` (owner) | Filters `entity`, `entity_id`, `actor`, `from`, `to`. |

**Team [P1]**

| Method and path | Permission | Notes |
|---|---|---|
| `GET/POST /members`, `PATCH /members/{id}` | `read`, `member.write` (owner) | Deactivate with `active=false`. No delete. |
| `PUT /members/{id}/credentials` | `member.write` (owner) | Body `{username, system_role, password}`. Password policy: at least 12 characters. |
| `GET/POST /project-roles` | `read`, `member.write` | |
| `GET /role-assignments` | `read` | Filter `member_id`, `status`. |
| `POST /role-assignments` | `role.propose` | Creates `proposed`. |
| `POST /role-assignments/{id}/confirm`, `/decline`, `/end` | `role.decide` (owner) | |
| `GET /responsibility` | `read` | Members, roles with status, open tasks, unowned tasks. |

**Content and production [P1]**

| Method and path | Permission | Notes |
|---|---|---|
| `GET /content` | `read` | Filters `status`, `pillar`, `type`, `platform`, `q`, `responsible`. |
| `POST /content` | `content.write` | Body: title, type (required); other fields optional. Starts `idea`. |
| `GET /content/{id}` | `read` | Includes claims, assets, checks, approval state (`current` or `stale`), publications, lint warnings. |
| `PATCH /content/{id}` | `content.write` | Needs `expected_version`. May invalidate approval (response field `approval_invalidated`). |
| `POST /content/{id}/transition` | per transition | Body `{to, note?}`. |
| `GET /content/{id}/gates` | `read` | Dry run. Returns all gates for the next transition with pass or fail. |
| `PUT /content/{id}/claims`, `PUT /content/{id}/assets` | `content.write` | Replaces the link set. |
| `PUT /content/{id}/checks/{key}` | `content.check` (owner) | Body `{confirmed: true|false}`. Stores the current hash. |
| `POST /content/{id}/approve` | `content.approve` (owner) | Body `{acknowledged_lint_rule_ids: [], note?}`. 409 `GUARD_FAILED` with all failed gates. |
| `POST /content/{id}/request-changes` | `content.approve` | Body `{note}` required. |
| `POST /content/{id}/derive` | `content.write` | Creates a new `idea` with `source_item_id`. |
| `POST /content/{id}/generate-tasks` | `task.write` | From the template by type. Idempotent by (item, stage). |
| `GET /content/{id}/history` | `read` | Approvals and audit rows for the item. |
| `GET/POST /tasks`, `GET/PATCH /tasks/{id}` | `read`, `task.write` | Filters `assignee`, `status`, `content_item_id`, `overdue`. |
| `POST /tasks/{id}/transition` | `task.write` | Body `{to, blocked_reason?}`. |
| `GET/POST /assets`, `GET/PATCH /assets/{id}` | `read`, `asset.write` | |

**Publishing [P2]**

| Method and path | Permission | Notes |
|---|---|---|
| `GET /publications` | `read` | Filters `from`, `to`, `platform`, `status`, `overdue`. |
| `POST /publications` | `publication.write` | Body `{content_item_id, platform, format, planned_at?}`. |
| `PATCH /publications/{id}` | `publication.write` | Planned time, notes. Editing a `published` row needs `publication.correct` (owner). |
| `POST /publications/{id}/transition` | `publication.write` | Body `{to: ready|skipped|failed|planned|published, published_at?, post_url?, failure_note?}`. |
| `GET /calendar?from&to` | `read` | `{publications[], cadence[{platform, format, week_start, actual, min, max, basis}]}`. |
| `GET/PATCH /platform-targets` | `read`, `target.write` (owner) | |
| `GET/POST /accounts`, `PATCH /accounts/{id}` | `read`, `account.write` | Handle only, no secrets. |
| `POST /templates/30-day-roadmap/import` | `template.import` (owner) | Idempotent. Returns created count. |
| `GET /export` | `export` (owner) | JSON of all project data, without hashes or sessions. |

**Community [P3]** (there are no bulk-create, bulk-tag, auto-reply, or send endpoints, by design)

| Method and path | Permission | Notes |
|---|---|---|
| `GET/POST /interactions`, `GET/PATCH /interactions/{id}` | `read`, `community.write` | |
| `POST /interactions/{id}/transition` | `community.write` | `closed` from `escalated` needs `escalation_decision_id` or a note, owner only. |
| `PUT /interactions/{id}/tags` | `community.write` | |
| `POST /interactions/{id}/create-idea` | `content.write` | |
| `GET/POST /interactions/{id}/replies` | `read`, `community.write` | Lint applied. |
| `POST /replies/{id}/approve` | `reply.approve` (owner) | |
| `POST /replies/{id}/mark-sent`, `/discard` | `community.write` | `mark-sent` needs prior approval. Records a human action only. |
| `GET/POST /content-permissions`, `POST /content-permissions/{id}/decide` | `read`, `community.write`, `permission.decide` (owner) | |
| `GET/POST /outreach`, `PATCH /outreach/{id}`, `POST /outreach/{id}/transition` | `read`, `community.write`, approve by owner | `target_kind` has no value for Speed. |

**Analytics [P4]**

| Method and path | Permission | Notes |
|---|---|---|
| `GET/POST /metrics`, `PATCH /metrics/{id}` | `read`, `metrics.write` | Overlapping period for the same publication returns 409 `CONFLICT`. |
| `PUT /baselines/{platform}` | `baseline.set` (owner) | Body `{week_start}`. |
| `GET/PUT /kpi-targets` | `read`, `target.write` (owner) | 409 if no baseline. |
| `GET /kpis?platform&week_start` | `read` | Computed values, each `{value|null, missing_inputs[]}`. |
| `GET /reports`, `GET /reports/{id}` | `read` | |
| `POST /reports/generate` | `report.write` | Body `{week_start}`. Creates or regenerates a `draft`. |
| `PATCH /reports/{id}` | `report.write` | `hypotheses_text`, `experiments_text`, `review_notes_text`, `owner_note` (owner only). |
| `POST /reports/{id}/finalize` | `report.finalize` (owner) | |
| `GET /reports/{id}/export.md` | `read` | Markdown. |
| `GET /metrics/export.csv` | `export` | |

### 7.2 Key request and response examples

`POST /content/{id}/approve` request: `{ "acknowledged_lint_rule_ids": ["..."], "note": "OK" }`. Success `200`: `{ "id": "...", "status": "approved", "approved_hash": "…", "approved_at": "…", "approved_by": "…" }`.

`POST /publications/{id}/transition` to `published`: `{ "to": "published", "published_at": "2026-12-20T03:00:00Z", "post_url": "https://…" }`. Success `200` with the publication and `content_status` (`scheduled` or `published`).

`GET /kpis?platform=tiktok&week_start=2026-12-14`:
```json
{ "platform": "tiktok", "week_start": "2026-12-14",
  "publications_counted": 3, "publications_total": 4,
  "kpis": { "share_rate": { "value": 0.021, "missing_inputs": [] },
            "follower_conversion": { "value": null, "missing_inputs": ["profile_visits"] } } }
```

## 8. Analytics and report computation

Metric snapshots are **period-based** (the values for the period the owner enters, not lifetime totals) (D-14). A snapshot covers 1 to 31 days. Two snapshots for one publication may not overlap.

**Week assignment.** A week is Monday to Sunday in Asia/Jakarta. A snapshot belongs to week W only if its whole period lies inside W. Others are listed as "partial coverage" and excluded from KPIs.

| KPI | Definition | Missing input behaviour |
|---|---|---|
| reach | Sum of per-publication `reach`, labelled "may double count people" | Excludes null snapshots, shows coverage `n of m publications` |
| share_rate | Σ shares ÷ Σ views, over snapshots with both values | null when no snapshot has both |
| comment_rate | Σ comments ÷ Σ views, same rule | same |
| saves | Σ saves | as reach |
| profile_visits | Σ profile_visits | as reach |
| follower_conversion | Σ follows_gained ÷ Σ profile_visits, over snapshots with both values | null when none |
| returning_viewers | Reported per snapshot, **not summed** across publications | Shown per publication only |
| meaningful_comments | Count of interactions with `meaningful = 1` received in the week (P3 data) | 0 only if interactions exist for the week, otherwise "not available" |

Division by zero returns null with the missing input named, never 0 and never infinity.

**Weekly report `data_json`** (computed only; text fields are separate and manual):
```json
{ "week_start": "...", "platforms": { "tiktok": { "kpis": {}, "vs_previous_week": {}, "vs_baseline": {},
  "coverage": {"counted": 0, "total": 0}, "missing_metrics": [] } },
  "top_shared": [], "top_commented": [], "interaction_themes": [], "escalations": 0,
  "limitations": ["manual data", "…"] }
```
Comparison fields are `{previous, current, delta_abs, delta_pct|null}` and are shown only when both sides exist. The UI labels the sections "Observations (computed)" and "Hypotheses and proposed experiments (written by people)". No sentence in the generated part uses causal language (a fixed template, tested). A third section, "Weekly review notes (written by people)", holds answers to the weekly review questions that computed data cannot answer: where new audiences came from, what drove profile visits and follows, and what to stop or fix. The system records no audience-source data.

## 9. Roles and access control

Three system roles. Each endpoint requires one permission code. The policy is a single table in `src/infra/auth/permissions.ts`. A table-driven test fails if any route lacks an entry.

| Permission | owner | contributor | viewer |
|---|---|---|---|
| `read` (all except audit and credentials) | ✓ | ✓ | ✓ |
| `audit.read`, `export`, `member.write`, `project.write`, `guardrail.write`, `target.write`, `template.import`, `baseline.set` | ✓ | | |
| `canon.write`, `canon.decide`, `decision.decide`, `claim.verify`, `role.decide`, `content.approve`, `content.check`, `permission.decide`, `reply.approve`, `report.finalize`, `publication.correct` | ✓ | | |
| `canon.request`, `decision.propose`, `role.propose` | ✓ | ✓ | |
| `claim.write` (not `VERIFIED`) | ✓ | ✓ | |
| `content.write`, `task.write`, `asset.write`, `publication.write`, `account.write`, `community.write`, `metrics.write`, `report.write` | ✓ | ✓ | |

Rules independent of role: locked canon cannot be edited directly by anyone. Approvals, role confirmations, and decision confirmations are never available to a non-owner and are never performed by the system. Responsibilities (project roles) are separate from system roles: a member with a `proposed` project role is not an assignee until confirmed (FR-TM-004).

## 10. Main screens

UI labels are Indonesian (D-12). Screens below use English names for the spec.

| Screen | Content | Phase |
|---|---|---|
| Login | Username, password, error state, lockout message | P1 |
| Command center | Widgets from FR-WS-008 | P1 |
| Canon | Grouped by scene, locked badge, version history, change requests, drift warning | P1 |
| Decisions | List, propose, confirm (owner) | P1 |
| Claims | Register with status filter, evidence form, linked content | P1 |
| Team | Members, project roles with status chips, propose/confirm, responsibility matrix | P1 |
| Content board | Columns by status, filters, quick idea capture | P1 |
| Content detail | Tabs: Brief, Tasks, Assets, Claims, Checks and approval (gate list), Publications, History | P1 (Publications tab P2) |
| Tasks | My tasks, all tasks, overdue, blocked | P1 |
| Assets | Registry with origin badge and disclosure | P1 |
| Calendar | Week and month, cadence versus target, overdue marks, publications of items not yet approved shown as "waiting for approval" | P2 |
| Publication dialog | Mark ready, log published (time, URL), log failure | P2 |
| Settings | Guardrails, lint rules, platform targets, accounts, roadmap import, export | P1 and P2 |
| Audit | Filterable log (owner) | P1 |
| Community inbox | Interactions, filters, escalation badge, "needs attention" list for unhandled items, weekly themes summary | P3 |
| Interaction detail | Tags, reply drafts and approval, create idea, permission request | P3 |
| Outreach | List and statuses | P3 |
| Metrics entry | Per publication form with optional fields, "not available" is the default | P4 |
| KPIs and weekly report | Observations, hypotheses, experiments, export | P4 |

Every screen has loading, empty, and error states. Forms label every field. State is shown with text as well as colour. A banner states "Data is entered manually" on analytics screens.

## 11. Deployment and operations

- **Run:** `npm run build && npm start` on one machine. Binds to `127.0.0.1:3100` (configurable). Single Node process. No background jobs: overdue and cadence are computed on read.
- **Config** (environment, validated at startup, fail fast): `OPS_DB_PATH` (default `data/ops.db`), `OPS_SESSION_SECRET` (random, at least 32 bytes, generated by `npm run init-env` into `.env.local`, which is git-ignored), `OPS_BIND_HOST`, `OPS_PORT`, `OPS_TZ` (default `Asia/Jakarta`), `OPS_CANON_SOURCE` (path to the markdown canon, for drift check), `LOG_LEVEL`.
- **Bootstrap:** `npm run migrate`, `npm run seed` (idempotent), `npm run seed:owner` (prompts for the owner's username and password, never uses a default).
- **Backup:** `npm run backup` uses the SQLite online backup API to write `data/backups/ops-<UTC timestamp>.db`. `npm run export` writes the JSON export. Restore is copying a backup over the database with the app stopped (documented, not automated).
- **Remote access:** out of scope (OQ-06). If ever needed: a TLS reverse proxy, `Secure` cookies (already set when the request is HTTPS), and a review of the rate limiter (which is in-memory, single process).
- **Data location:** `data/` is git-ignored. The database holds personal handles and comments, so it is not committed.

## 12. Security considerations

| Threat | Control |
|---|---|
| Credential theft | scrypt hashing with per-user salt, constant-time compare, no default password, minimum length 12, no password in logs. |
| Session theft | Random 256-bit token, only its SHA-256 stored, `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS, 8 hour idle timeout, 7 day absolute timeout, logout revokes. |
| CSRF | `SameSite=Lax`, JSON-only mutations, `Origin` check against the host. |
| Brute force | Per username and IP limiter, 5 failures in 15 minutes returns 429. |
| Privilege escalation | Server-side permission table, owner-only actions listed in §9, no role taken from request bodies, tests cover every route and role. |
| Injection | Parameterized SQL only, zod schemas on every input, lint phrases are literals (no regex, so no ReDoS). |
| XSS | React escaping, no `dangerouslySetInnerHTML`, CSP header `default-src 'self'`, comment text rendered as text. |
| Data tampering | Audit log append-only by trigger, approvals tied to a content hash, locked canon trigger. |
| Secrets | No secrets in the repository. `.env.local` and `data/` ignored. No platform credentials stored, ever. |
| Wrong external action | There is no code that posts, messages, or calls any platform. Tests assert no outbound network use. |
| Data loss | WAL, backup command, JSON export, transactions. |

## 13. Observability and testing approach

- JSON logs: `{ts, level, correlation_id, actor, route, status, duration_ms}`. Correlation ID from `X-Correlation-Id` or generated, returned in the error envelope, stored in audit rows.
- Test layers: **domain** (pure: states, gates, lint, hash, KPI math, report), **service** (in-memory SQLite with real migrations), **API** (route handlers with fake session), **UI** (Testing Library on key flows), **security** (permission matrix, hostile input, cookie flags, no outbound network).
- Fixtures use fictional data. No test needs the network.

## 14. Seed data

Seeds are curated JSON in `apps/ops/seed/`, derived from the sources, applied idempotently by stable keys.

| Seed | Content |
|---|---|
| `project` | Identity, objectives, success definition (C-01 to C-03). Canon source hash of `knowledge/02-creative-canon.md`. |
| `canon` | One item per locked line and rule from C-04 to C-09 (`confirmed`, `locked`). Open items (duration, Scene 2 to 4 script, storyboard, footage list, voice-over, music, schedule, distribution strategy, task split) as `open`. Scene 2 statistics as `draft`. Duration is recorded as open with both documented values (2 to 2.5 minutes, about 3 minutes) and no choice. |
| `guardrails` | The 14 project principles plus the integrity rules (research, community, creative), and the two strategy guardrails from C-19 (no pressure for attention, no trend-chasing at the story's expense). |
| `lint_rules` | Starter phrases, for example claims that Speed knows Dika, will reply, will collaborate, "pasti dibalas"; claims of having visited Raja Ampat; "bantu gue sampai ke Speed", "help me reach Speed". Owner-editable. |
| `claims` | The 15 existing claims with their statuses. |
| `members`, `project_roles`, `role_assignments` | Dika (owner, login created by `seed:owner`). Panji Galih Aksapra (no login) with a `proposed` `recording_support` assignment and a note "Not confirmed. Dika contacted him about help; his commitment is unconfirmed." Roles from the catalogue. |
| `content` | `CI-0001` debut item (`in_production`) with the Raja Ampat AI asset linked. |
| `assets` | Raja Ampat AI visual: `ai_generated`, `symbolic_visual`, disclosure "AI-generated symbolic visual. Dika has not claimed to have visited." |
| `platform_targets` | Proposed cadence from [05]. |
| `roadmap` | The four-week template tasks (Week 1 to 4) and the seven launch-checklist tasks (tag `launch:`), all unassigned. Imported by an explicit owner action, not at seed time. |

## 15. Requirements traceability

| Requirement | Where it is designed |
|---|---|
| FR-WS-001 | §5.2 `project`, §7.1 `/project`, §14 seed |
| FR-WS-002 | §5.2 `canon_item`, version, change request, lock trigger. §6.5. §7.1 canon endpoints |
| FR-WS-003 | §3 (canon source), §5.1 `project.canon_source_sha256`, §7.1 `/canon/drift` |
| FR-WS-004 | §5.2 `guardrail`, §7.1, §14 |
| FR-WS-005 | §5.2 `decision`, §6.5, §7.1 |
| FR-WS-006 | §5.2 `claim` (VERIFIED CHECK), §6.5, §7.1, §14 |
| FR-WS-007 | §5.1 `audit_log` and triggers, §2.2 rule 2, §7.1 `/audit` |
| FR-WS-008 | §10 Command center |
| FR-TM-001, FR-TM-002 | §5.1 `member`, `project_role`, §7.1 Team |
| FR-TM-003 | §5.1 `role_assignment`, §6.4 |
| FR-TM-004 | §5.3 note on the assignment rule, §6.3, §7 error `ROLE_NOT_CONFIRMED` |
| FR-TM-005 | §7.1 `/responsibility`, §10 Team |
| FR-TM-006 | §9, §2.2 |
| FR-CP-001 | §5.3 `content_item`, §7.1 Content |
| FR-CP-002 | §6.1 state diagram, gate catalogue, §7.1 transition and gates |
| FR-CP-003 | §6.1 G-01, §5.4 `publication` |
| FR-CP-004 | §7.1 `POST /content` (idea with title and type), §10 Content board |
| FR-CP-005 | §6.1 G-07 and the debut item note, §5.3 (no dialogue column) |
| FR-CP-006 | §6.1 G-04 (`canon_integrity` wording for non-debut items) |
| FR-CP-007 | §5.3 CTA CHECK, §6.1 G-06 |
| FR-CP-008 | §6.1 G-05, §5.3 `content_claim` |
| FR-CP-009 | §5.2 `lint_rule`, §6.1 G-09, §5.3 `content_approval.acknowledged_lint_json`, §12 (literal phrases) |
| FR-CP-010 | §6.1 content hash, `content_approval`, edit-after-publish rule |
| FR-CP-011 | §7.1 `/calendar`, §10 Calendar |
| FR-PR-001 | §7.1 `/content/{id}/generate-tasks` (templates implemented in task T-12) |
| FR-PR-002 | §5.3 `task`, §6.3 |
| FR-PR-003 | §5.3 `asset` (disclosure CHECK), §7.1 assets |
| FR-PR-004 | §6.1 G-04 (`ai_visuals_not_misrepresented`), §14 seed asset |
| FR-PR-005 | §6.1 G-03 |
| FR-PB-001 | §5.4 `publication` |
| FR-PB-002 | §6.2 R-1 to R-3 |
| FR-PB-003 | §6.2 log published, §1, §12 (no outbound network), D-18 |
| FR-PB-004 | §6.1 (`scheduled`, `published` transitions), §6.2 |
| FR-PB-005 | §5.3 `source_item_id`, §7.1 `/content/{id}/derive` |
| FR-PB-006 | §5.4 `platform_target`, §7.1 `/platform-targets`, `/calendar` cadence |
| FR-PB-007 | §7.1 `overdue` filter, §11 (computed on read) |
| FR-PB-008 | §5.4 `account` |
| FR-PB-009 | §7.1 `/templates/30-day-roadmap/import`, §14 `roadmap` (includes the launch-checklist tasks) |
| FR-PB-010 | §10 Calendar (shows publications of unapproved items as waiting for approval) |
| FR-CM-001, FR-CM-002 | §5.5 `interaction`, §6.5, §7.1 Community |
| FR-CM-003 | §5.5 `reply_draft`, §6.5, §7.1 |
| FR-CM-004 | §5.5 `content_permission`, §6.1 G-08 |
| FR-CM-005 | §5.5 `outreach` (no Speed target kind), §6.5 |
| FR-CM-006 | §7.1 `/interactions/{id}/create-idea` |
| FR-CM-007 | §10 Community inbox (needs-attention list, weekly summary in report) |
| FR-CM-008 | §7.1 Community note (no bulk, auto-reply, or send endpoints), D-18 |
| FR-AN-001 | §5.6 `metric_snapshot`, §8 |
| FR-AN-002 | §5.6 `baseline`, `kpi_target` (FK to baseline), §7.1 |
| FR-AN-003 | §8 KPI table |
| FR-AN-004 | §5.6 `weekly_report` (incl. `review_notes_text`), §7.1 `PATCH /reports/{id}`, §8 |
| FR-AN-005 | §7.1 `/reports/{id}/export.md`, `/metrics/export.csv` |
| NFR-01 | §2, §11 |
| NFR-02 | §9, §12, §7 (auth) |
| NFR-03 | §2.2 rules 3 and 4, §12 |
| NFR-04 | §5 (CHECKs, triggers, FKs), §2.2 rule 2 |
| NFR-05 | §5.1, §2.2 rule 2 |
| NFR-06 | §7 (`expected_version`), D-16 |
| NFR-07 | §5 conventions, §8, D-13 |
| NFR-08 | §3, §7 error envelope |
| NFR-09 | §13 |
| NFR-10 | §5 indexes, task T-24 benchmark |
| NFR-11 | §10 |
| NFR-12 | §11 backup and export, §7.1 `/export` |
| NFR-13 | §13, §2.2 rule 1 |
| NFR-14 | §4.2, §12, §7.1 (handles and entered text only) |
| NFR-15 | §2.2, §2.4 |
| MVP acceptance scenario (`requirements.md` §9) | §6.6, task T-25 |
