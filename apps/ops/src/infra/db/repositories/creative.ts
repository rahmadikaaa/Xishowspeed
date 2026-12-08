import type { CreativeKind, CreativeStatus } from "@/domain/creative";
import type { Db } from "@/infra/db/connection";
export interface CreativeRow {
  id: string; content_id: string; kind: CreativeKind; scene_no: number | null; title: string; body: string; url: string | null;
  status: CreativeStatus; position: number; row_version: number; approved_by: string | null; approved_at: string | null;
  created_by: string | null; created_at: string; updated_at: string;
}
export type CreativeFields = Pick<CreativeRow, "kind" | "scene_no" | "title" | "body" | "url" | "status" | "position">;
export const findCreative = (db: Db, id: string) => db.prepare("SELECT * FROM creative_item WHERE id = ?").get(id) as CreativeRow | undefined;
export function listCreative(db: Db, contentId: string, kind?: string) {
  const w = kind ? " AND kind = ?" : "";
  return db
    .prepare(`SELECT * FROM creative_item WHERE content_id = ?${w} ORDER BY kind, COALESCE(scene_no, 0), position, created_at, id`)
    .all(...(kind ? [contentId, kind] : [contentId])) as CreativeRow[];
}
export const nextPosition = (db: Db, contentId: string) =>
  (db.prepare("SELECT COALESCE(MAX(position), 0) + 1 n FROM creative_item WHERE content_id = ?").get(contentId) as { n: number }).n;
export const sceneTaken = (db: Db, contentId: string, sceneNo: number, exceptId?: string) =>
  !!db.prepare("SELECT 1 FROM creative_item WHERE content_id = ? AND kind = 'scene' AND scene_no = ? AND id IS NOT ?").get(contentId, sceneNo, exceptId ?? null);
export function insertCreative(db: Db, id: string, contentId: string, f: CreativeFields, by: string | null, now: string): void {
  db.prepare(
    `INSERT INTO creative_item (id, content_id, kind, scene_no, title, body, url, status, position, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, contentId, f.kind, f.scene_no, f.title, f.body, f.url, f.status, f.position, by, now, now);
}
export function updateCreative(db: Db, id: string, f: CreativeFields, now: string): void {
  db.prepare(
    `UPDATE creative_item SET kind = ?, scene_no = ?, title = ?, body = ?, url = ?, status = ?, position = ?,
       row_version = row_version + 1, updated_at = ? WHERE id = ?`,
  ).run(f.kind, f.scene_no, f.title, f.body, f.url, f.status, f.position, now, id);
}
export function approveCreative(db: Db, id: string, by: string, now: string): void {
  db.prepare("UPDATE creative_item SET status = 'approved', approved_by = ?, approved_at = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?")
    .run(by, now, now, id);
}