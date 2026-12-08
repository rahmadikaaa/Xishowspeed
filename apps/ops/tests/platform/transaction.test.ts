import { beforeEach, describe, expect, it } from "vitest";
import { assertRowVersion, DomainError } from "@/domain/errors";
import type { Db } from "@/infra/db/connection";
import { withTransaction, type TxDeps } from "@/infra/db/transaction";
import { createTestDb } from "../helpers/db";

let db: Db;
let d: TxDeps;
const ctx = { actorMemberId: null, correlationId: "corr-1" };
const rows = (t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;
const insertRole = (code: string) =>
  db.prepare("INSERT INTO project_role (id, code, name, description) VALUES (?, ?, 'n', 'd')").run(code, code);

beforeEach(() => {
  db = createTestDb();
  let n = 0;
  d = { db, clock: { now: () => new Date("2026-01-02T03:04:05Z") }, ids: { next: () => `id-${++n}` } };
});

describe("withTransaction", () => {
  it("writes the mutation and exactly one audit row with all fields", () => {
    const out = withTransaction(d, ctx, (tx) => {
      tx.prepare("INSERT INTO project_role (id, code, name, description) VALUES ('r1','R1','n','d')").run();
      return { result: "ok", audit: { action: "role.create", entity: "project_role", entityId: "r1", before: null, after: { code: "R1" } } };
    });
    expect(out).toBe("ok");
    expect(rows("project_role")).toBe(1);
    expect(db.prepare("SELECT * FROM audit_log").all()).toEqual([{
      id: "id-1", at: "2026-01-02T03:04:05.000Z", actor_member_id: null, action: "role.create",
      entity: "project_role", entity_id: "r1", correlation_id: "corr-1", before_json: "null", after_json: '{"code":"R1"}',
    }]);
  });

  it("a failing operation leaves no data change and no audit row", () => {
    expect(() =>
      withTransaction(d, ctx, (tx) => {
        tx.prepare("INSERT INTO project_role (id, code, name, description) VALUES ('r1','R1','n','d')").run();
        throw new DomainError("CONFLICT", "boom");
      }),
    ).toThrow("boom");
    expect(rows("project_role")).toBe(0);
    expect(rows("audit_log")).toBe(0);
  });

  it("rolls the mutation back if the audit insert fails", () => {
    insertRole("dup"); // id 'id-1' is used for the audit row; make it collide
    db.prepare("INSERT INTO audit_log (id, at, action, entity, entity_id, correlation_id) VALUES ('id-1','t','a','e','1','c')").run();
    expect(() =>
      withTransaction(d, ctx, (tx) => {
        tx.prepare("INSERT INTO project_role (id, code, name, description) VALUES ('r2','R2','n','d')").run();
        return { result: 1, audit: { action: "a", entity: "e", entityId: "2" } };
      }),
    ).toThrow();
    expect(rows("project_role")).toBe(1);
    expect(rows("audit_log")).toBe(1);
  });
});

describe("assertRowVersion", () => {
  it("passes on a match and throws STALE_VERSION otherwise", () => {
    expect(() => assertRowVersion(3, 3)).not.toThrow();
    expect(() => assertRowVersion(4, 3)).toThrowError(expect.objectContaining({ code: "STALE_VERSION" }));
  });
});
