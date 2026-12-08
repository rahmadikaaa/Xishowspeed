import type { Db } from "@/infra/db/connection";
export interface WorkflowRow {
  id: string; content_id: string; name: string; definition: string; created_by: string | null; created_at: string; updated_at: string;
}
export const findWorkflow = (db: Db, id: string) => db.prepare("SELECT * FROM workflow WHERE id = ?").get(id) as WorkflowRow | undefined;
export const listWorkflows = (db: Db, contentId: string) =>
  db.prepare("SELECT * FROM workflow WHERE content_id = ? ORDER BY name").all(contentId) as WorkflowRow[];
export const findWorkflowByName = (db: Db, contentId: string, name: string) =>
  db.prepare("SELECT * FROM workflow WHERE content_id = ? AND name = ?").get(contentId, name) as WorkflowRow | undefined;
export const insertWorkflow = (db: Db, id: string, contentId: string, name: string, definition: string, by: string | null, now: string) =>
  db.prepare("INSERT INTO workflow (id, content_id, name, definition, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(id, contentId, name, definition, by, now, now);
export const updateWorkflow = (db: Db, id: string, definition: string, now: string) =>
  db.prepare("UPDATE workflow SET definition = ?, updated_at = ? WHERE id = ?").run(definition, now, id);
/** The task generated for a node, if any. */
export const taskByKey = (db: Db, contentId: string, templateKey: string) =>
  db.prepare("SELECT id, code FROM task WHERE content_id = ? AND template_key = ?").get(contentId, templateKey) as { id: string; code: string } | undefined;
