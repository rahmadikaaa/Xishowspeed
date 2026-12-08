-- Migration 002: workspace (design.md section 5.2)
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
