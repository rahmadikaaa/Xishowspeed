import type { AssetType } from "@/domain/asset";
import type { Db } from "@/infra/db/connection";
export interface AssetRow {
  id: string; code: string; content_id: string; name: string; asset_type: AssetType; description: string; location: string;
  ai_generated: number; disclosure_note: string | null; row_version: number; created_by: string | null; created_at: string; updated_at: string;
}
export type AssetFields = Pick<AssetRow, "name" | "asset_type" | "description" | "location" | "disclosure_note"> & { ai_generated: boolean };
export const findAsset = (db: Db, id: string) => db.prepare("SELECT * FROM asset WHERE id = ?").get(id) as AssetRow | undefined;
export function listAssets(db: Db, f: { content_id?: string; asset_type?: string; limit: number; offset: number }) {
  const set = Object.entries({ content_id: f.content_id, asset_type: f.asset_type }).filter(([, v]) => v !== undefined);
  const w = set.length ? "WHERE " + set.map(([k]) => `${k} = ?`).join(" AND ") : "";
  const a = set.map(([, v]) => v);
  return {
    items: db.prepare(`SELECT * FROM asset ${w} ORDER BY code LIMIT ? OFFSET ?`).all(...a, f.limit, f.offset) as AssetRow[],
    total: (db.prepare(`SELECT COUNT(*) n FROM asset ${w}`).get(...a) as { n: number }).n,
  };
}
export function insertAsset(db: Db, id: string, contentId: string, f: AssetFields, by: string | null, now: string): void {
  const n = (db.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(code, 4) AS INTEGER)), 0) + 1 n FROM asset").get() as { n: number }).n;
  db.prepare(
    `INSERT INTO asset (id, code, content_id, name, asset_type, description, location, ai_generated, disclosure_note, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, `AS-${String(n).padStart(4, "0")}`, contentId, f.name, f.asset_type, f.description, f.location, f.ai_generated ? 1 : 0, f.disclosure_note, by, now, now);
}
export function updateAsset(db: Db, id: string, f: AssetFields, now: string): void {
  db.prepare(
    `UPDATE asset SET name = ?, asset_type = ?, description = ?, location = ?, ai_generated = ?, disclosure_note = ?,
       row_version = row_version + 1, updated_at = ? WHERE id = ?`,
  ).run(f.name, f.asset_type, f.description, f.location, f.ai_generated ? 1 : 0, f.disclosure_note, now, id);
}