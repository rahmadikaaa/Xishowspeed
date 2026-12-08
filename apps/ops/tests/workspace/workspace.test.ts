import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@/infra/auth/password";
import { LoginLimiter } from "@/infra/auth/ratelimit";
import type { Db } from "@/infra/db/connection";
import { createAuthHandlers } from "@/infra/http/auth-handlers";
import { createGuard } from "@/infra/http/guard";
import { createWorkspaceHandlers } from "@/infra/http/workspace-handlers";
import { createLogger } from "@/infra/logger";
import { createAuthService } from "@/services/auth";
import { createWorkspaceService } from "@/services/workspace";
import { createTestDb } from "../helpers/db";

const PASSWORD = "correct horse battery";
const HOST = "http://127.0.0.1:3100";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
});

let db: Db;
let seq: number;
let h: ReturnType<typeof createWorkspaceHandlers>;
const clock = { now: () => new Date("2030-01-01T00:00:00Z") };
const ids = { next: () => `id-${++seq}` };
const cookies: Record<string, string> = {};

function addMember(username: string, role: "owner" | "contributor" | "viewer") {
  db.prepare(
    `INSERT INTO member (id, display_name, username, password_hash, system_role, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, 'x', 'x')`,
  ).run(`m-${username}`, username, username, hash, role);
}
const addCanon = (id: string, locked: number) =>
  db
    .prepare(
      `INSERT INTO canon_item (id, key, category, scene_no, title, body, status, locked, source_ref, updated_at)
       VALUES (?, ?, 'dialogue', 1, 'T', 'original', ?, ?, 'ref', 'x')`,
    )
    .run(id, `key-${id}`, locked ? "confirmed" : "open", locked);

beforeEach(async () => {
  db = createTestDb();
  seq = 0;
  const logger = createLogger({ level: "error", write: () => {} });
  const a = createAuthService({ db, clock, ids, logger, limiter: new LoginLimiter(clock) });
  const guard = createGuard(a);
  h = createWorkspaceHandlers({ workspace: createWorkspaceService({ db, clock, ids }), guard, logger, ids });
  const auth = createAuthHandlers({ auth: a, guard, logger, ids });
  addMember("dika", "owner");
  addMember("sam", "contributor");
  addMember("vie", "viewer");
  for (const u of ["dika", "sam", "vie"]) {
    const res = await auth.login(req("POST", "/auth/login", { username: u, password: PASSWORD }));
    cookies[u] = res.headers.get("set-cookie")!.split(";")[0]!;
  }
  db.prepare(
    `INSERT INTO project (id, name, identity_line, background, objective_a, objective_b, success_definition, updated_at)
     VALUES (1, 'Proj', 'line', 'bg', 'a', 'b', 'done', 'x')`,
  ).run();
  addCanon("c-lock", 1);
  addCanon("c-open", 0);
  db.prepare("INSERT INTO guardrail (id, code, text, area, source_ref) VALUES ('g-1', 'C-01', 'Be honest', 'all', 'ref')").run();
});

function req(method: string, p: string, body?: unknown, as?: string) {
  const headers: Record<string, string> = { "content-type": "application/json", host: "127.0.0.1:3100", origin: HOST };
  if (as) headers.cookie = cookies[as]!;
  return new Request(`${HOST}/api/v1${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
const auditCount = () => (db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'project.update'").get() as { n: number }).n;

describe("project", () => {
  it("any role reads; only the owner updates; the change is audited", async () => {
    expect((await (await h.getProject(req("GET", "/project", undefined, "vie"))).json()).name).toBe("Proj");
    expect((await h.updateProject(req("PATCH", "/project", { name: "X" }, "sam"))).status).toBe(403);
    expect(auditCount()).toBe(0);
    const res = await h.updateProject(req("PATCH", "/project", { name: "Renamed", status: "production" }, "dika"));
    expect(await res.json()).toMatchObject({ name: "Renamed", status: "production" });
    expect(auditCount()).toBe(1);
  });
  it("rejects an empty patch and fields the owner may not edit", async () => {
    expect((await h.updateProject(req("PATCH", "/project", {}, "dika"))).status).toBe(422);
    expect((await h.updateProject(req("PATCH", "/project", { canon_source_sha256: "x" }, "dika"))).status).toBe(422);
    expect(auditCount()).toBe(0);
  });
  it("overview returns project, owner, and canon and guardrail counts", async () => {
    const body = await (await h.getOverview(req("GET", "/project/overview", undefined, "vie"))).json();
    expect(body).toMatchObject({
      project: { name: "Proj" }, owner: { id: "m-dika", display_name: "dika" },
      canon_total: 2, canon_locked: 1, guardrails_active: 1,
    });
    expect((await h.getOverview(req("GET", "/project/overview"))).status).toBe(401);
  });
});

describe("canon and guardrails are read-only", () => {
  it("lists and reads canon with filters", async () => {
    const list = await (await h.listCanon(req("GET", "/canon?status=open", undefined, "vie"))).json();
    expect(list.items.map((i: { id: string }) => i.id)).toEqual(["c-open"]);
    expect((await h.listCanon(req("GET", "/canon?category=bogus", undefined, "vie"))).status).toBe(422);
    expect((await (await h.getCanon(req("GET", "/canon/c-lock", undefined, "vie"), "c-lock")).json()).locked).toBe(1);
    expect((await h.getCanon(req("GET", "/canon/nope", undefined, "vie"), "nope")).status).toBe(404);
  });
  it("lists guardrails", async () => {
    expect((await (await h.listGuardrails(req("GET", "/guardrails?area=all", undefined, "vie"))).json()).total).toBe(1);
  });
  it("the handlers expose no canon or guardrail write", () => {
    expect(Object.keys(h).filter((k) => /edit|create|update|approve|reject|withdraw/i.test(k))).toEqual(["updateProject"]);
  });
  it("database: a raw UPDATE of a locked body is blocked; unlocked and title-only updates pass", () => {
    expect(() => db.prepare("UPDATE canon_item SET body = 'raw' WHERE id = 'c-lock'").run()).toThrow(/LOCKED_CANON_ITEM/);
    expect(() => db.prepare("UPDATE canon_item SET body = 'raw' WHERE id = 'c-open'").run()).not.toThrow();
    expect(() => db.prepare("UPDATE canon_item SET title = 'new' WHERE id = 'c-lock'").run()).not.toThrow();
    expect((db.prepare("SELECT body FROM canon_item WHERE id = 'c-lock'").get() as { body: string }).body).toBe("original");
  });
});
