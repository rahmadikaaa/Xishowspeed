import type { Clock } from "@/infra/clock";
import type { IdGenerator } from "@/infra/ids";
import type { Db } from "./connection";

export interface AuditEntry {
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}
export interface AuditContext {
  actorMemberId: string | null;
  correlationId: string;
}
export interface TxDeps {
  db: Db;
  clock: Clock;
  ids: IdGenerator;
}

/**
 * Runs a mutation and its audit row in ONE transaction. `fn` must return the audit entry with its
 * result, so a mutation cannot be written without one. If `fn` or the audit insert throws, both roll back.
 * `fn` must be synchronous (better-sqlite3 transactions are).
 */
export function withTransaction<T>(
  d: TxDeps,
  ctx: AuditContext,
  fn: (db: Db) => { result: T; audit: AuditEntry },
): T {
  return d.db.transaction(() => {
    const { result, audit } = fn(d.db);
    d.db
      .prepare(
        `INSERT INTO audit_log (id, at, actor_member_id, action, entity, entity_id, correlation_id, before_json, after_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        d.ids.next(), d.clock.now().toISOString(), ctx.actorMemberId, audit.action, audit.entity, audit.entityId,
        ctx.correlationId,
        audit.before === undefined ? null : JSON.stringify(audit.before),
        audit.after === undefined ? null : JSON.stringify(audit.after),
      );
    return result;
  })();
}
