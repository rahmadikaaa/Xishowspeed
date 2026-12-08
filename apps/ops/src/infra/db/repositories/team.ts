import type { SystemRole } from "@/infra/auth/permissions";
import type { Db } from "@/infra/db/connection";
import type { AssignmentStatus } from "@/domain/team";

// Never select password_hash here: member rows leave the repository without credentials.
export interface MemberRow {
  id: string;
  display_name: string;
  contact_note: string | null;
  username: string | null;
  system_role: SystemRole | null;
  active: number;
  created_at: string;
  updated_at: string;
}
export interface ProjectRoleRow {
  id: string;
  code: string;
  name: string;
  description: string;
}
export interface AssignmentRow {
  id: string;
  member_id: string;
  project_role_id: string;
  status: AssignmentStatus;
  note: string | null;
  proposed_by: string;
  proposed_at: string;
  decided_by: string | null;
  decided_at: string | null;
}
export interface OpenTaskRow {
  id: string;
  code: string;
  title: string;
  status: string;
  due_date: string | null;
  assignee_member_id: string | null;
  /** 1 when the assignee holds at least one confirmed project role. */
  assignee_confirmed: number;
}

const MEMBER_COLS = "id, display_name, contact_note, username, system_role, active, created_at, updated_at";

export const findMember = (db: Db, id: string) =>
  db.prepare(`SELECT ${MEMBER_COLS} FROM member WHERE id = ?`).get(id) as MemberRow | undefined;

export function listMembers(db: Db, p: { limit: number; offset: number }) {
  const items = db
    .prepare(`SELECT ${MEMBER_COLS} FROM member ORDER BY created_at, id LIMIT ? OFFSET ?`)
    .all(p.limit, p.offset) as MemberRow[];
  return { items, total: (db.prepare("SELECT COUNT(*) n FROM member").get() as { n: number }).n };
}

export const insertMember = (db: Db, m: { id: string; displayName: string; contactNote: string | null; now: string }) =>
  void db
    .prepare("INSERT INTO member (id, display_name, contact_note, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)")
    .run(m.id, m.displayName, m.contactNote, m.now, m.now);

export const updateMember = (db: Db, m: { id: string; displayName: string; contactNote: string | null; active: number; now: string }) =>
  void db
    .prepare("UPDATE member SET display_name = ?, contact_note = ?, active = ?, updated_at = ? WHERE id = ?")
    .run(m.displayName, m.contactNote, m.active, m.now, m.id);

export const usernameTakenByOther = (db: Db, username: string, memberId: string) =>
  db.prepare("SELECT 1 FROM member WHERE username = ? AND id <> ?").get(username, memberId) !== undefined;

export function setCredentials(
  db: Db,
  c: { id: string; username: string; systemRole: SystemRole; passwordHash: string; now: string },
): void {
  db.prepare("UPDATE member SET username = ?, system_role = ?, password_hash = ?, updated_at = ? WHERE id = ?").run(
    c.username, c.systemRole, c.passwordHash, c.now, c.id,
  );
}

/** A credentials change or deactivation must end the member's live sessions. */
export const revokeMemberSessions = (db: Db, memberId: string, at: string) =>
  void db.prepare("UPDATE session SET revoked_at = ? WHERE member_id = ? AND revoked_at IS NULL").run(at, memberId);

export const listProjectRoles = (db: Db) =>
  db.prepare("SELECT id, code, name, description FROM project_role ORDER BY code").all() as ProjectRoleRow[];

export const findProjectRole = (db: Db, id: string) =>
  db.prepare("SELECT id, code, name, description FROM project_role WHERE id = ?").get(id) as ProjectRoleRow | undefined;

export const projectRoleCodeExists = (db: Db, code: string) =>
  db.prepare("SELECT 1 FROM project_role WHERE code = ?").get(code) !== undefined;

export const insertProjectRole = (db: Db, r: ProjectRoleRow) =>
  void db.prepare("INSERT INTO project_role (id, code, name, description) VALUES (?, ?, ?, ?)").run(r.id, r.code, r.name, r.description);

export const findAssignment = (db: Db, id: string) =>
  db.prepare("SELECT * FROM role_assignment WHERE id = ?").get(id) as AssignmentRow | undefined;

export function listAssignments(db: Db, f: { memberId?: string; status?: string; limit: number; offset: number }) {
  const where: string[] = [];
  const args: string[] = [];
  if (f.memberId) { where.push("member_id = ?"); args.push(f.memberId); }
  if (f.status) { where.push("status = ?"); args.push(f.status); }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const items = db
    .prepare(`SELECT * FROM role_assignment ${w} ORDER BY proposed_at, id LIMIT ? OFFSET ?`)
    .all(...args, f.limit, f.offset) as AssignmentRow[];
  const total = (db.prepare(`SELECT COUNT(*) n FROM role_assignment ${w}`).get(...args) as { n: number }).n;
  return { items, total };
}

export const activeAssignmentExists = (db: Db, memberId: string, roleId: string) =>
  db
    .prepare("SELECT 1 FROM role_assignment WHERE member_id = ? AND project_role_id = ? AND status IN ('proposed','confirmed')")
    .get(memberId, roleId) !== undefined;

export const insertAssignment = (db: Db, a: AssignmentRow) =>
  void db
    .prepare(
      `INSERT INTO role_assignment (id, member_id, project_role_id, status, note, proposed_by, proposed_at)
       VALUES (?, ?, ?, 'proposed', ?, ?, ?)`,
    )
    .run(a.id, a.member_id, a.project_role_id, a.note, a.proposed_by, a.proposed_at);

export const decideAssignment = (db: Db, d: { id: string; status: AssignmentStatus; by: string; at: string }) =>
  void db.prepare("UPDATE role_assignment SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?").run(d.status, d.by, d.at, d.id);

/** Current (proposed or confirmed) assignments with role names, for the responsibility view. */
export const listCurrentAssignments = (db: Db) =>
  db
    .prepare(
      `SELECT a.id, a.member_id, a.status, r.code AS role_code, r.name AS role_name
       FROM role_assignment a JOIN project_role r ON r.id = a.project_role_id
       WHERE a.status IN ('proposed','confirmed') ORDER BY r.code, a.id`,
    )
    .all() as { id: string; member_id: string; status: AssignmentStatus; role_code: string; role_name: string }[];

/**
 * Open tasks (todo, in_progress, blocked, review).
 */
export function listOpenTasks(db: Db): OpenTaskRow[] {
  return db
    .prepare(
      `SELECT t.id, t.code, t.title, t.status, t.due_date, t.assignee_member_id,
              EXISTS (SELECT 1 FROM role_assignment a WHERE a.member_id = t.assignee_member_id AND a.status = 'confirmed') AS assignee_confirmed
       FROM task t WHERE t.status IN ('todo','in_progress','blocked','review') ORDER BY t.due_date IS NULL, t.due_date, t.code`,
    )
    .all() as OpenTaskRow[];
}
