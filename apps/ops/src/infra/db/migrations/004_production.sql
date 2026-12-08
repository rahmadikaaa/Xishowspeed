-- Migration 004: creative workspace (T-08), tasks (T-09), assets (T-10), review (T-11).

-- Creative items: script, storyboard, scene breakdown (six scenes), production notes, references.
-- Approved text is locked; canon stays authoritative and is never written from here.
CREATE TABLE creative_item (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES content_item(id),
  kind TEXT NOT NULL CHECK (kind IN ('script','storyboard','scene','production_note','reference')),
  scene_no INTEGER CHECK (scene_no BETWEEN 1 AND 6),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  url TEXT,
  status TEXT NOT NULL CHECK (status IN ('draft','proposed','approved','reference')),
  position INTEGER NOT NULL DEFAULT 0,
  row_version INTEGER NOT NULL DEFAULT 1,
  approved_by TEXT REFERENCES member(id),   -- NULL on an approved row = approved in the canon source
  approved_at TEXT,
  created_by TEXT REFERENCES member(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK ((kind = 'scene') = (scene_no IS NOT NULL)),
  CHECK ((kind = 'reference') = (status = 'reference')),
  CHECK (status <> 'approved' OR approved_at IS NOT NULL)
);
CREATE UNIQUE INDEX ux_creative_scene ON creative_item(content_id, scene_no) WHERE kind = 'scene';
CREATE INDEX ix_creative_content ON creative_item(content_id, kind, position);
CREATE TRIGGER creative_approved_locked BEFORE UPDATE ON creative_item
WHEN OLD.status = 'approved' AND (NEW.title <> OLD.title OR NEW.body <> OLD.body OR NEW.url IS NOT OLD.url OR NEW.status <> OLD.status)
BEGIN SELECT RAISE(ABORT, 'LOCKED_CREATIVE_ITEM'); END;

-- Production tasks. Dates are Asia/Jakarta calendar dates (YYYY-MM-DD); duration is derived on read.
CREATE TABLE task (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,                -- 'TK-0001'
  content_id TEXT NOT NULL REFERENCES content_item(id),
  title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  assignee_member_id TEXT REFERENCES member(id),
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','blocked','review','done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  start_date TEXT, due_date TEXT,
  is_milestone INTEGER NOT NULL DEFAULT 0 CHECK (is_milestone IN (0,1)),
  blocked_reason TEXT,
  completed_at TEXT,
  template_key TEXT,                                             -- set by the debut checklist; makes generation idempotent
  row_version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES member(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (start_date IS NULL OR due_date IS NULL OR start_date <= due_date),
  CHECK (status <> 'blocked' OR COALESCE(length(trim(blocked_reason)), 0) > 0),
  CHECK ((status = 'done') = (completed_at IS NOT NULL))
);
CREATE UNIQUE INDEX ux_task_template ON task(content_id, template_key) WHERE template_key IS NOT NULL;
CREATE INDEX ix_task_content ON task(content_id, status);
CREATE TABLE task_dependency (
  task_id TEXT NOT NULL REFERENCES task(id),
  depends_on_task_id TEXT NOT NULL REFERENCES task(id),
  PRIMARY KEY (task_id, depends_on_task_id),
  CHECK (task_id <> depends_on_task_id)
);

-- Asset registry: references to local paths or URLs only.
CREATE TABLE asset (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,                -- 'AS-0001'
  content_id TEXT NOT NULL REFERENCES content_item(id),
  name TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('image','video','audio','ai_visual','document','external_reference')),
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL,
  ai_generated INTEGER NOT NULL DEFAULT 0 CHECK (ai_generated IN (0,1)),
  disclosure_note TEXT,
  row_version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES member(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (asset_type <> 'ai_visual' OR ai_generated = 1),
  CHECK (ai_generated = 0 OR COALESCE(length(trim(disclosure_note)), 0) > 0)
);
CREATE INDEX ix_asset_content ON asset(content_id);

-- Review history: append-only.
CREATE TABLE review_event (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES content_item(id),
  kind TEXT NOT NULL CHECK (kind IN ('submitted','note','revision_requested','revision_completed','approved','reopened')),
  note TEXT,
  request_id TEXT REFERENCES review_event(id),                   -- revision_completed points at its revision_requested
  actor_member_id TEXT REFERENCES member(id),
  at TEXT NOT NULL
);
CREATE INDEX ix_review_content ON review_event(content_id, at);
CREATE UNIQUE INDEX ux_review_request_done ON review_event(request_id) WHERE kind = 'revision_completed';
CREATE TRIGGER review_no_update BEFORE UPDATE ON review_event BEGIN SELECT RAISE(ABORT, 'REVIEW_APPEND_ONLY'); END;
CREATE TRIGGER review_no_delete BEFORE DELETE ON review_event BEGIN SELECT RAISE(ABORT, 'REVIEW_APPEND_ONLY'); END;
