import type { ContentStatus } from "@/domain/content";
import type { Db } from "@/infra/db/connection";

export interface ContentRow {
  id: string; code: string; title: string; content_type: string; description: string; creative_brief: string;
  status: ContentStatus; target_platform: string | null; format: string | null;
  owner_member_id: string | null; row_version: number; created_by: string | null; created_at: string; updated_at: string;
}
export type ContentFields = Pick<ContentRow, "title" | "content_type" | "description" | "creative_brief" | "target_platform" | "format" | "owner_member_id">;

// A NULL owner means the project owner (the seeded item has no member to point at yet).
const SELECT = `SELECT c.id, c.code, c.title, c.content_type, c.description, c.creative_brief, c.status, c.target_platform,
  c.format, COALESCE(c.owner_member_id, (SELECT id FROM member WHERE system_role = 'owner' AND active = 1)) AS owner_member_id,
  c.row_version, c.created_by, c.created_at, c.updated_at FROM content_item c`;

export const findContent = (db: Db, id: string) => db.prepare(`${SELECT} WHERE c.id = ?`).get(id) as ContentRow | undefined;

export function listContent(db: Db, f: { status?: string; limit: number; offset: number }) {
  const w = f.status ? "WHERE c.status = ?" : "";
  const a = f.status ? [f.status] : [];
  return {
    items: db.prepare(`${SELECT} ${w} ORDER BY c.code LIMIT ? OFFSET ?`).all(...a, f.limit, f.offset) as ContentRow[],
    total: (db.prepare(`SELECT COUNT(*) n FROM content_item c ${w}`).get(...a) as { n: number }).n,
  };
}

export function insertContent(db: Db, id: string, f: ContentFields, by: string, now: string): void {
  const n = (db.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(code, 4) AS INTEGER)), 0) + 1 n FROM content_item").get() as { n: number }).n;
  db.prepare(
    `INSERT INTO content_item (id, code, title, content_type, description, creative_brief, target_platform, format,
       owner_member_id, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, `CI-${String(n).padStart(4, "0")}`, f.title, f.content_type, f.description, f.creative_brief, f.target_platform,
    f.format, f.owner_member_id, by, now, now);
}

export function updateContent(db: Db, id: string, f: ContentFields, now: string): void {
  db.prepare(
    `UPDATE content_item SET title = ?, content_type = ?, description = ?, creative_brief = ?, target_platform = ?, format = ?,
       owner_member_id = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?`,
  ).run(f.title, f.content_type, f.description, f.creative_brief, f.target_platform, f.format, f.owner_member_id, now, id);
}

export function setContentStatus(db: Db, id: string, status: ContentStatus, now: string): void {
  db.prepare("UPDATE content_item SET status = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?").run(status, now, id);
}

export const activeMemberExists = (db: Db, id: string) =>
  !!db.prepare("SELECT 1 FROM member WHERE id = ? AND active = 1").get(id);
