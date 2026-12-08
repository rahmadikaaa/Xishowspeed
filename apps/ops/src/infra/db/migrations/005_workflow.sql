-- Migration 005: workflow designer (WF-001). A workflow is a saved definition (nodes + edges as JSON).
-- Generated work lives in task / task_dependency; task.template_key = 'wf:<workflow id>:<node key>' links the two.
CREATE TABLE workflow (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES content_item(id),
  name TEXT NOT NULL,
  definition TEXT NOT NULL,
  created_by TEXT REFERENCES member(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (content_id, name)
);
