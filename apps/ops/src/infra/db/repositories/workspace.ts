import type { Db } from "@/infra/db/connection";

export interface ProjectRow {
  id: number; name: string; identity_line: string; background: string; objective_a: string; objective_b: string;
  success_definition: string; status: string; canon_source_path: string | null; canon_source_sha256: string | null; updated_at: string;
}
export interface CanonRow {
  id: string; key: string; category: string; scene_no: number | null; title: string; body: string; status: string;
  locked: number; source_ref: string; position: number; version: number; updated_by: string | null; updated_at: string;
}
export interface GuardrailRow { id: string; code: string; text: string; area: string; source_ref: string; active: number }

const count = (db: Db, sql: string, args: unknown[] = []) => (db.prepare(sql).get(...args) as { n: number }).n;

/** Builds `WHERE a = ? AND b = ?` from the filters that are set. */
function where(f: Record<string, string | number | undefined>) {
  const set = Object.entries(f).filter(([, v]) => v !== undefined);
  return {
    sql: set.length ? "WHERE " + set.map(([k]) => `${k} = ?`).join(" AND ") : "",
    args: set.map(([, v]) => v),
  };
}

// project
export const getProject = (db: Db) => db.prepare("SELECT * FROM project WHERE id = 1").get() as ProjectRow | undefined;
export function updateProject(db: Db, p: ProjectRow): void {
  db.prepare(
    `UPDATE project SET name = ?, identity_line = ?, background = ?, objective_a = ?, objective_b = ?,
     success_definition = ?, status = ?, updated_at = ? WHERE id = 1`,
  ).run(p.name, p.identity_line, p.background, p.objective_a, p.objective_b, p.success_definition, p.status, p.updated_at);
}

/** The project owner is the one member with system role `owner`. */
export const findOwner = (db: Db) =>
  db.prepare("SELECT id, display_name FROM member WHERE system_role = 'owner' AND active = 1").get() as
    { id: string; display_name: string } | undefined;

export const countWorkspace = (db: Db) => ({
  canon_total: count(db, "SELECT COUNT(*) n FROM canon_item"),
  canon_locked: count(db, "SELECT COUNT(*) n FROM canon_item WHERE locked = 1"),
  guardrails_active: count(db, "SELECT COUNT(*) n FROM guardrail WHERE active = 1"),
});

// canon (read-only)
export const findCanon = (db: Db, id: string) =>
  db.prepare("SELECT * FROM canon_item WHERE id = ?").get(id) as CanonRow | undefined;

export function listCanon(db: Db, f: { category?: string; scene_no?: number; status?: string; limit: number; offset: number }) {
  const w = where({ category: f.category, scene_no: f.scene_no, status: f.status });
  return {
    items: db
      .prepare(`SELECT * FROM canon_item ${w.sql} ORDER BY scene_no, position, key LIMIT ? OFFSET ?`)
      .all(...w.args, f.limit, f.offset) as CanonRow[],
    total: count(db, `SELECT COUNT(*) n FROM canon_item ${w.sql}`, w.args),
  };
}

// guardrails (read-only)
export function listGuardrails(db: Db, f: { area?: string; limit: number; offset: number }) {
  const w = where({ area: f.area });
  return {
    items: db.prepare(`SELECT * FROM guardrail ${w.sql} ORDER BY code LIMIT ? OFFSET ?`).all(...w.args, f.limit, f.offset) as GuardrailRow[],
    total: count(db, `SELECT COUNT(*) n FROM guardrail ${w.sql}`, w.args),
  };
}
