import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@/infra/auth/password";
import { LoginLimiter } from "@/infra/auth/ratelimit";
import type { Db } from "@/infra/db/connection";
import { createAuthHandlers } from "@/infra/http/auth-handlers";
import { createContentHandlers } from "@/infra/http/content-handlers";
import { createGuard } from "@/infra/http/guard";
import { createLogger } from "@/infra/logger";
import { createAuthService } from "@/services/auth";
import { createContentService } from "@/services/content";
import { createTestDb } from "../helpers/db";

const PASSWORD = "correct horse battery";
const HOST = "http://127.0.0.1:3100";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
});

let db: Db;
let seq: number;
let h: ReturnType<typeof createContentHandlers>;
const clock = { now: () => new Date("2030-01-01T00:00:00Z") };
const ids = { next: () => `id-${++seq}` };
const cookies: Record<string, string> = {};

function addMember(username: string, role: "owner" | "contributor" | "viewer") {
  db.prepare(
    `INSERT INTO member (id, display_name, username, password_hash, system_role, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, 'x', 'x')`,
  ).run(`m-${username}`, username, username, hash, role);
}

beforeEach(async () => {
  db = createTestDb();
  seq = 0;
  const logger = createLogger({ level: "error", write: () => {} });
  const a = createAuthService({ db, clock, ids, logger, limiter: new LoginLimiter(clock) });
  const guard = createGuard(a);
  h = createContentHandlers({ content: createContentService({ db, clock, ids }), guard, logger, ids });
  const auth = createAuthHandlers({ auth: a, guard, logger, ids });
  addMember("dika", "owner");
  addMember("sam", "contributor");
  addMember("vie", "viewer");
  for (const u of ["dika", "sam", "vie"]) {
    const res = await auth.login(req("POST", "/auth/login", { username: u, password: PASSWORD }));
    cookies[u] = res.headers.get("set-cookie")!.split(";")[0]!;
  }
});

function req(method: string, p: string, body?: unknown, as?: string) {
  const headers: Record<string, string> = { "content-type": "application/json", host: "127.0.0.1:3100", origin: HOST };
  if (as) headers.cookie = cookies[as]!;
  return new Request(`${HOST}/api/v1${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
const create = (body: unknown, as = "dika") => h.create(req("POST", "/content", body, as));
const move = (id: string, to: string, v: number, as = "dika") =>
  h.transition(req("POST", `/content/${id}/transition`, { to, expected_version: v }, as), id);

describe("create and read", () => {
  it("owner creates an item with the next code and defaults; it is audited", async () => {
    const res = await create({ title: "Teaser", content_type: "short" });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      code: "CI-0002", title: "Teaser", status: "idea", owner_member_id: "m-dika", description: "", target_platform: null, row_version: 1,
    });
    expect(db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'content.create'").get()).toEqual({ n: 1 });
  });
  it("rejects bad input; a viewer cannot create", async () => {
    expect((await create({ title: "", content_type: "short" })).status).toBe(422);
    expect((await create({ title: "x", content_type: "nope" })).status).toBe(422);
    expect((await create({ title: "x", content_type: "short", status: "approved" })).status).toBe(422);
    expect((await create({ title: "x", content_type: "short", owner_member_id: "ghost" })).status).toBe(422);
    expect((await create({ title: "x", content_type: "short" }, "vie")).status).toBe(403);
  });
  it("lists with a status filter and reads one; unknown id is 404", async () => {
    const { id } = await (await create({ title: "A", content_type: "post" })).json();
    const all = await (await h.list(req("GET", "/content", undefined, "vie"))).json();
    expect(all.total).toBe(2);
    const idea = await (await h.list(req("GET", "/content?status=idea", undefined, "vie"))).json();
    expect(idea.items.map((i: { code: string }) => i.code)).toEqual(["CI-0002"]);
    expect((await (await h.get(req("GET", `/content/${id}`, undefined, "vie"), id)).json()).title).toBe("A");
    expect((await h.get(req("GET", "/content/nope", undefined, "vie"), "nope")).status).toBe(404);
    expect((await h.list(req("GET", "/content"))).status).toBe(401);
  });
  it("the debut video CI-0001 is the initial item, owned by the project owner", async () => {
    const item = await (await h.get(req("GET", "/content/content-ci-0001", undefined, "vie"), "content-ci-0001")).json();
    expect(item).toMatchObject({
      code: "CI-0001", title: "Dika × IShowSpeed: Debut Video", content_type: "debut_video", status: "in_production", owner_member_id: "m-dika",
    });
  });
});

describe("update", () => {
  it("edits fields, bumps the version, and rejects stale versions and status edits", async () => {
    const id = "content-ci-0001";
    const patch = (b: unknown, as = "dika") => h.update(req("PATCH", `/content/${id}`, b, as), id);
    const res = await patch({ expected_version: 1, description: "New text", target_platform: "youtube" });
    expect(await res.json()).toMatchObject({ description: "New text", target_platform: "youtube", row_version: 2 });
    expect((await patch({ expected_version: 1, title: "Late" })).status).toBe(409);
    expect((await patch({ expected_version: 2, status: "approved" })).status).toBe(422);
    expect((await patch({ expected_version: 2 })).status).toBe(422);
    expect((await patch({ expected_version: 2, title: "x" }, "vie")).status).toBe(403);
    expect(db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'content.update'").get()).toEqual({ n: 1 });
  });
});

describe("status transitions", () => {
  it("moves forward one step at a time; skips, backwards moves, and unknown targets fail", async () => {
    const { id } = await (await create({ title: "T", content_type: "reel" })).json();
    expect(await (await move(id, "planning", 1)).json()).toMatchObject({ status: "planning", row_version: 2 });
    expect((await move(id, "review", 2)).status).toBe(409);
    expect((await move(id, "idea", 2)).status).toBe(409);
    expect((await move(id, "bogus", 2)).status).toBe(422);
    expect((await move(id, "in_production", 1)).status).toBe(409); // stale version
    expect((await move("nope", "planning", 1)).status).toBe(404);
  });
  it("walks the whole path; only the owner approves; published is final", async () => {
    const id = "content-ci-0001"; // starts in_production
    expect((await move(id, "review", 1, "sam")).status).toBe(200);
    expect((await move(id, "approved", 2, "sam")).status).toBe(403);
    expect((await move(id, "approved", 2)).status).toBe(200);
    expect((await move(id, "published", 3)).status).toBe(200);
    expect((await move(id, "published", 4)).status).toBe(409);
    expect(db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'content.transition'").get()).toEqual({ n: 3 });
  });
});

describe("locked canon", () => {
  it("content writes never change canon, and the handlers expose no canon write", async () => {
    db.prepare(
      `INSERT INTO canon_item (id, key, category, scene_no, title, body, status, locked, source_ref, updated_at)
       VALUES ('c1', 'k1', 'dialogue', 1, 'T', 'approved line', 'confirmed', 1, 'ref', 'x')`,
    ).run();
    await h.update(req("PATCH", "/content/content-ci-0001", { expected_version: 1, creative_brief: "x" }, "dika"), "content-ci-0001");
    expect(db.prepare("SELECT body, version FROM canon_item WHERE id = 'c1'").get()).toEqual({ body: "approved line", version: 1 });
    expect(Object.keys(h).filter((k) => /canon/i.test(k))).toEqual([]);
    expect(() => db.prepare("UPDATE canon_item SET body = 'raw' WHERE id = 'c1'").run()).toThrow(/LOCKED_CANON_ITEM/);
  });
});
