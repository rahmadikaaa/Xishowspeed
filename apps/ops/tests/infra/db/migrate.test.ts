import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openDb, readSchemaVersion } from "@/infra/db/connection";
import { loadMigrations, migrate } from "@/infra/db/migrate";
import { createTestDb } from "../../helpers/db";

const T = "2026-01-01T00:00:00Z";
const addMember = (db: ReturnType<typeof createTestDb>, id: string, role: string | null, user: string | null, hash: string | null) =>
  db
    .prepare("INSERT INTO member (id, display_name, username, password_hash, system_role, created_at, updated_at) VALUES (?, 'X', ?, ?, ?, ?, ?)")
    .run(id, user, hash, role, T, T);

describe("migrations", () => {
  it("running migrate twice changes nothing", () => {
    const db = createTestDb();
    const before = db.prepare("SELECT name, sql FROM sqlite_master ORDER BY name").all();
    expect(migrate(db)).toBe(5);
    expect(db.pragma("user_version", { simple: true })).toBe(5);
    expect(db.prepare("SELECT name, sql FROM sqlite_master ORDER BY name").all()).toEqual(before);
  });

  it("stops when user_version is higher than the code supports", () => {
    const db = openDb(":memory:");
    db.pragma("user_version = 99");
    expect(() => migrate(db)).toThrow(/newer than this code supports/);
  });

  it("loads numbered migration files in order", () => {
    expect(loadMigrations().map((m) => m.version)).toEqual([1, 2, 3, 4, 5]);
  });

  it("enforces foreign keys", () => {
    const db = createTestDb();
    expect(() =>
      db.prepare("INSERT INTO session (id, member_id, token_hash, created_at, last_seen_at, expires_at) VALUES ('s','nobody','h',?,?,?)").run(T, T, T),
    ).toThrow(/FOREIGN KEY/);
  });

  it("audit_log is append-only", () => {
    const db = createTestDb();
    db.prepare("INSERT INTO audit_log (id, at, action, entity, entity_id, correlation_id) VALUES ('a',?,'x','e','1','c')").run(T);
    expect(() => db.prepare("UPDATE audit_log SET action = 'y'").run()).toThrow(/AUDIT_APPEND_ONLY/);
    expect(() => db.prepare("DELETE FROM audit_log").run()).toThrow(/AUDIT_APPEND_ONLY/);
  });

  it("allows only one owner", () => {
    const db = createTestDb();
    addMember(db, "m1", "owner", "dika", "h1");
    expect(() => addMember(db, "m2", "owner", "other", "h2")).toThrow(/UNIQUE/);
  });

  it("requires a password hash with a username", () => {
    const db = createTestDb();
    expect(() => addMember(db, "m1", "viewer", "v", null)).toThrow(/CHECK/);
    expect(() => addMember(db, "m2", null, null, null)).not.toThrow();
  });

  it("readSchemaVersion returns 0 for a missing file and the real version for a file", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "ops-db-"));
    try {
      const file = path.join(dir, "sub", "t.db");
      expect(readSchemaVersion(file)).toBe(0);
      const db = openDb(file);
      migrate(db);
      db.close();
      expect(readSchemaVersion(file)).toBe(5);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
