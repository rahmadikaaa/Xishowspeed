import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { seedFirstVideo } from "@/infra/db/seed";
import { CANON, CLAIMS, GUARDRAILS, PROJECT } from "@/infra/db/seed-data";
import { createTestDb } from "../helpers/db";

const deps = () => {
  let n = 0;
  return { clock: { now: () => new Date("2030-01-01T00:00:00Z") }, ids: { next: () => `seed-${++n}` } };
};
const TABLES = ["project", "canon_item", "guardrail", "claim", "project_role", "creative_item", "task", "member", "role_assignment", "content_item"];
const snapshot = (db: ReturnType<typeof createTestDb>) =>
  Object.fromEntries(TABLES.map((t) => [t, db.prepare(`SELECT * FROM ${t} ORDER BY 1`).all()]));
const addOwner = (db: ReturnType<typeof createTestDb>) =>
  db.prepare(
    "INSERT INTO member (id, display_name, username, password_hash, system_role, active, created_at, updated_at) VALUES ('m-dika', 'Dika', 'dika', 'hash', 'owner', 1, 'x', 'x')",
  ).run();

describe("first video bootstrap", () => {
  it("initializes a fresh database and keeps the existing CI-0001 from migration 003 (no duplicate)", () => {
    const db = createTestDb();
    expect(seedFirstVideo(db, deps())).toBeGreaterThan(0);
    expect(db.prepare("SELECT code, title, status FROM content_item").all()).toEqual([
      { code: "CI-0001", title: "Dika × IShowSpeed: Debut Video", status: "in_production" },
    ]);
    expect(db.prepare("SELECT name, identity_line FROM project").get()).toEqual({ name: PROJECT.name, identity_line: PROJECT.identity_line });
    expect(db.prepare("SELECT COUNT(*) n FROM task WHERE content_id = 'content-ci-0001'").get()).toEqual({ n: 10 });
    expect(db.prepare("SELECT COUNT(*) n FROM creative_item WHERE kind = 'scene'").get()).toEqual({ n: 6 });
    expect(db.prepare("SELECT COUNT(*) n FROM guardrail").get()).toEqual({ n: GUARDRAILS.length });
  });

  it("is idempotent: a second run inserts nothing and leaves every table identical", () => {
    const db = createTestDb();
    addOwner(db);
    seedFirstVideo(db, deps());
    const first = snapshot(db);
    const audits = (db.prepare("SELECT COUNT(*) n FROM audit_log").get() as { n: number }).n;
    expect(seedFirstVideo(db, deps())).toBe(0);
    expect(snapshot(db)).toEqual(first);
    expect(db.prepare("SELECT COUNT(*) n FROM audit_log").get()).toEqual({ n: audits });
  });

  it("owner rows wait for the owner; a later run adds them without duplicating anything", () => {
    const db = createTestDb();
    seedFirstVideo(db, deps());
    expect(db.prepare("SELECT COUNT(*) n FROM role_assignment").get()).toEqual({ n: 0 });
    addOwner(db);
    expect(seedFirstVideo(db, deps())).toBeGreaterThan(0);
    expect(db.prepare("SELECT COUNT(*) n FROM task").get()).toEqual({ n: 10 });
  });

  it("Panji is a proposed collaborator with no login, no confirmed role, and no tasks; Dika owns the project", () => {
    const db = createTestDb();
    addOwner(db);
    seedFirstVideo(db, deps());
    expect(db.prepare("SELECT username, password_hash, system_role FROM member WHERE id = 'member-panji'").get())
      .toEqual({ username: null, password_hash: null, system_role: null });
    expect(db.prepare("SELECT r.code, a.status FROM role_assignment a JOIN project_role r ON r.id = a.project_role_id WHERE a.member_id = 'member-panji'").all())
      .toEqual([{ code: "recording_support", status: "proposed" }]);
    expect(db.prepare("SELECT COUNT(*) n FROM task WHERE assignee_member_id IS NOT NULL").get()).toEqual({ n: 0 });
    expect(db.prepare("SELECT status FROM role_assignment WHERE member_id = 'm-dika'").all()).toEqual([{ status: "confirmed" }]);
  });

  it("seeds no passwords or secrets", () => {
    const db = createTestDb();
    seedFirstVideo(db, deps());
    expect(db.prepare("SELECT COUNT(*) n FROM member WHERE password_hash IS NOT NULL OR username IS NOT NULL").get()).toEqual({ n: 0 });
    expect(db.prepare("SELECT COUNT(*) n FROM session").get()).toEqual({ n: 0 });
  });

  it("approved canon and guardrail text matches the source document; statistics stay UNVERIFIED", () => {
    const source = readFileSync(
      path.resolve(import.meta.dirname, "../../../../docs/DIKA-ISHOWSPEED-AGENT-DOCS/knowledge/02-creative-canon.md"), "utf8");
    const normalized = source.replace(/[“”]/g, "");
    const missing = [...CANON.map((c) => c.body), ...GUARDRAILS, ...CLAIMS].filter((t) => !normalized.includes(t));
    expect(missing).toEqual([]);
    const db = createTestDb();
    seedFirstVideo(db, deps());
    expect(db.prepare("SELECT DISTINCT evidence_status s FROM claim").all()).toEqual([{ s: "UNVERIFIED" }]);
    expect(db.prepare("SELECT COUNT(*) n FROM canon_item WHERE category = 'dialogue' AND locked = 1").get()).toEqual({ n: 7 });
  });
});
