import type { Db } from "@/infra/db/connection";
import type { SystemRole } from "@/infra/auth/permissions";

export interface MemberLogin {
  id: string;
  display_name: string;
  username: string;
  password_hash: string;
  system_role: SystemRole;
  active: number;
}

export interface SessionRow {
  id: string;
  member_id: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
  username: string;
  display_name: string;
  system_role: SystemRole;
  active: number;
}

export function findMemberByUsername(db: Db, username: string): MemberLogin | undefined {
  return db
    .prepare(
      "SELECT id, display_name, username, password_hash, system_role, active FROM member WHERE username = ?",
    )
    .get(username) as MemberLogin | undefined;
}

export function ownerExists(db: Db): boolean {
  return db.prepare("SELECT 1 FROM member WHERE system_role = 'owner'").get() !== undefined;
}

export function insertOwner(
  db: Db,
  m: { id: string; displayName: string; username: string; passwordHash: string; now: string },
): void {
  db.prepare(
    `INSERT INTO member (id, display_name, username, password_hash, system_role, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'owner', 1, ?, ?)`,
  ).run(m.id, m.displayName, m.username, m.passwordHash, m.now, m.now);
}

export function insertAudit(
  db: Db,
  a: { id: string; at: string; actor: string; action: string; entity: string; entityId: string; correlationId: string },
): void {
  db.prepare(
    `INSERT INTO audit_log (id, at, actor_member_id, action, entity, entity_id, correlation_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(a.id, a.at, a.actor, a.action, a.entity, a.entityId, a.correlationId);
}

export function insertSession(
  db: Db,
  s: { id: string; memberId: string; tokenHash: string; now: string; expiresAt: string },
): void {
  db.prepare(
    `INSERT INTO session (id, member_id, token_hash, created_at, last_seen_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(s.id, s.memberId, s.tokenHash, s.now, s.now, s.expiresAt);
}

export function findSessionByTokenHash(db: Db, tokenHash: string): SessionRow | undefined {
  return db
    .prepare(
      `SELECT s.id, s.member_id, s.last_seen_at, s.expires_at, s.revoked_at,
              m.username, m.display_name, m.system_role, m.active
       FROM session s JOIN member m ON m.id = s.member_id WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as SessionRow | undefined;
}

export function touchSession(db: Db, id: string, at: string): void {
  db.prepare("UPDATE session SET last_seen_at = ? WHERE id = ?").run(at, id);
}

export function revokeSession(db: Db, id: string, at: string): void {
  db.prepare("UPDATE session SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL").run(at, id);
}
