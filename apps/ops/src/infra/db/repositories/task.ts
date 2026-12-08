import type { TaskStatus } from "@/domain/task";
import type { Db } from "@/infra/db/connection";
export interface TaskRow {
  id: string; code: string; content_id: string; title: string; description: string; assignee_member_id: string | null;
  status: TaskStatus; priority: string; start_date: string | null; due_date: string | null; is_milestone: number;
  blocked_reason: string | null; completed_at: string | null; template_key: string | null; row_version: number;
  created_by: string | null; created_at: string; updated_at: string;
}
export type TaskFields = Pick<TaskRow, "title" | "description" | "assignee_member_id" | "priority" | "start_date" | "due_date" | "is_milestone">;
export const findTask = (db: Db, id: string) => db.prepare("SELECT * FROM task WHERE id = ?").get(id) as TaskRow | undefined;
export function listTasks(db: Db, f: { content_id?: string; status?: string; assignee_member_id?: string; limit: number; offset: number }) {
  const set = Object.entries({ content_id: f.content_id, status: f.status, assignee_member_id: f.assignee_member_id }).filter(([, v]) => v !== undefined);
  const w = set.length ? "WHERE " + set.map(([k]) => `${k} = ?`).join(" AND ") : "";
  const a = set.map(([, v]) => v);
  return {
    items: db.prepare(`SELECT * FROM task ${w} ORDER BY code LIMIT ? OFFSET ?`).all(...a, f.limit, f.offset) as TaskRow[],
    total: (db.prepare(`SELECT COUNT(*) n FROM task ${w}`).get(...a) as { n: number }).n,
  };
}
/** task id -> ids it depends on, for the given tasks (or every task of one content item). */
export function dependencyMap(db: Db, contentId: string): Map<string, string[]> {
  const rows = db
    .prepare("SELECT d.task_id, d.depends_on_task_id FROM task_dependency d JOIN task t ON t.id = d.task_id WHERE t.content_id = ? ORDER BY d.depends_on_task_id")
    .all(contentId) as { task_id: string; depends_on_task_id: string }[];
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.task_id, [...(map.get(r.task_id) ?? []), r.depends_on_task_id]);
  return map;
}
export function replaceDependencies(db: Db, taskId: string, deps: readonly string[]): void {
  db.prepare("DELETE FROM task_dependency WHERE task_id = ?").run(taskId);
  const ins = db.prepare("INSERT INTO task_dependency (task_id, depends_on_task_id) VALUES (?, ?)");
  for (const dep of new Set(deps)) ins.run(taskId, dep);
}
export const nextTaskCode = (db: Db) => {
  const n = (db.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(code, 4) AS INTEGER)), 0) + 1 n FROM task").get() as { n: number }).n;
  return `TK-${String(n).padStart(4, "0")}`;
};
export function insertTask(db: Db, id: string, contentId: string, f: TaskFields, by: string | null, now: string, templateKey: string | null = null): void {
  db.prepare(
    `INSERT INTO task (id, code, content_id, title, description, assignee_member_id, priority, start_date, due_date, is_milestone,
       template_key, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, nextTaskCode(db), contentId, f.title, f.description, f.assignee_member_id, f.priority, f.start_date, f.due_date, f.is_milestone,
    templateKey, by, now, now);
}
export function updateTask(db: Db, id: string, f: TaskFields, now: string): void {
  db.prepare(
    `UPDATE task SET title = ?, description = ?, assignee_member_id = ?, priority = ?, start_date = ?, due_date = ?, is_milestone = ?,
       row_version = row_version + 1, updated_at = ? WHERE id = ?`,
  ).run(f.title, f.description, f.assignee_member_id, f.priority, f.start_date, f.due_date, f.is_milestone, now, id);
}
export function setTaskStatus(db: Db, id: string, s: { status: TaskStatus; blocked_reason: string | null; completed_at: string | null }, now: string): void {
  db.prepare("UPDATE task SET status = ?, blocked_reason = ?, completed_at = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?")
    .run(s.status, s.blocked_reason, s.completed_at, now, id);
}
export const templateKeys = (db: Db, contentId: string) =>
  new Set((db.prepare("SELECT template_key k FROM task WHERE content_id = ? AND template_key IS NOT NULL").all(contentId) as { k: string }[]).map((r) => r.k));
/** Assignment needs at least one confirmed project role (D-11). */
export const hasConfirmedRole = (db: Db, memberId: string) =>
  !!db.prepare("SELECT 1 FROM role_assignment a JOIN member m ON m.id = a.member_id WHERE a.member_id = ? AND a.status = 'confirmed' AND m.active = 1").get(memberId);