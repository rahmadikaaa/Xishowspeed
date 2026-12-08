-- Migration 003: content items (T-07). Simplified from design.md section 5.3: no hash, derivation, or CTA fields.
CREATE TABLE content_item (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,               -- 'CI-0001'
  title TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN
    ('debut_video','video_clip','short','reel','story','post','behind_the_scenes','follow_up_video')),
  description TEXT NOT NULL DEFAULT '',
  creative_brief TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'idea'
    CHECK (status IN ('idea','planning','in_production','review','approved','published')),
  target_platform TEXT CHECK (target_platform IN ('tiktok','instagram','youtube')),
  format TEXT,
  owner_member_id TEXT REFERENCES member(id),                    -- NULL = the project owner
  row_version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES member(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

-- First item. Platform and format are left empty on purpose: the sources do not fix them.
-- Dialogue is not stored here; it stays in the locked canon.
INSERT INTO content_item (id, code, title, content_type, description, creative_brief, status, created_at, updated_at)
VALUES ('content-ci-0001', 'CI-0001', 'Dika × IShowSpeed: Debut Video', 'debut_video',
        'Debut video of the Dika × IShowSpeed project.',
        'See the project canon. Approved dialogue and locked creative decisions are read-only and are not copied into this field.',
        'in_production', '2026-12-06T00:00:00.000Z', '2026-12-06T00:00:00.000Z');
