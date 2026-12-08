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
