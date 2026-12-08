import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LoginLimiter } from "@/infra/auth/ratelimit";
import { hashPassword, verifyPassword } from "@/infra/auth/password";
import type { Db } from "@/infra/db/connection";
import { createGuard } from "@/infra/http/guard";
import { createTeamHandlers } from "@/infra/http/team-handlers";
import { createLogger } from "@/infra/logger";
import { createAuthHandlers } from "@/infra/http/auth-handlers";
import { createAuthService } from "@/services/auth";
import { createTeamService } from "@/services/team";
import { createTestDb } from "../helpers/db";

const PASSWORD = "correct horse battery";
const HOST = "http://127.0.0.1:3100";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
});

let db: Db;
let seq: number;
let h: ReturnType<typeof createTeamHandlers>;
let auth: ReturnType<typeof createAuthHandlers>;
let teamService: ReturnType<typeof createTeamService>;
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
  teamService = createTeamService({ db, clock, ids });
  h = createTeamHandlers({ team: teamService, guard, logger, ids });
  auth = createAuthHandlers({ auth: a, guard, logger, ids });
  addMember("dika", "owner");
  addMember("sam", "contributor");
  addMember("vie", "viewer");
  for (const u of ["dika", "sam", "vie"]) {
    const res = await auth.login(req("POST", "/auth/login", { username: u, password: PASSWORD }));
    cookies[u] = res.headers.get("set-cookie")!.split(";")[0]!;
  }
  db.prepare("INSERT INTO project_role (id, code, name, description) VALUES ('r-rec', 'recording_support', 'Recording support', 'Records')").run();
  db.prepare(
    `INSERT INTO member (id, display_name, active, created_at, updated_at) VALUES ('m-panji', 'Panji', 1, 'x', 'x')`,
  ).run();
});

function req(method: string, path: string, body?: unknown, as?: string) {
  const headers: Record<string, string> = { "content-type": "application/json", host: "127.0.0.1:3100", origin: HOST };
  if (as) headers.cookie = cookies[as]!;
  return new Request(`${HOST}/api/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
const propose = async (as = "sam") =>
  (await (await h.proposeAssignment(req("POST", "/role-assignments", { member_id: "m-panji", project_role_id: "r-rec" }, as))).json());

describe("members", () => {
  it("owner creates, updates, and deactivates a member; nothing deletes", async () => {
    const created = await h.createMember(req("POST", "/members", { display_name: "Rina", contact_note: "wa" }, "dika"));
    expect(created.status).toBe(201);
    const { id } = await created.json();
    const patched = await h.updateMember(req("PATCH", `/members/${id}`, { active: false }, "dika"), id);
    expect((await patched.json()).active).toBe(0);
    const list = await (await h.listMembers(req("GET", "/members", undefined, "vie"))).json();
    expect(list.items.map((m: { id: string }) => m.id)).toContain(id);
    expect(JSON.stringify(list)).not.toContain("password_hash");
  });
  it("contributor and viewer get 403 on every member write, anonymous gets 401", async () => {
    for (const who of ["sam", "vie"]) {
      expect((await h.createMember(req("POST", "/members", { display_name: "X" }, who))).status).toBe(403);
      expect((await h.updateMember(req("PATCH", "/members/m-sam", { active: false }, who), "m-sam")).status).toBe(403);
      expect((await h.setCredentials(req("PUT", "/members/m-sam/credentials", { username: "abc", system_role: "viewer", password: "x" }, who), "m-sam")).status).toBe(403);
      expect((await h.createProjectRole(req("POST", "/project-roles", { code: "xx", name: "n", description: "d" }, who))).status).toBe(403);
    }
    expect((await h.createMember(req("POST", "/members", { display_name: "X" }))).status).toBe(401);
  });
  it("validates input: unknown field, empty patch, unknown member", async () => {
    expect((await h.createMember(req("POST", "/members", { display_name: "X", admin: true }, "dika"))).status).toBe(422);
    expect((await h.updateMember(req("PATCH", "/members/m-sam", {}, "dika"), "m-sam")).status).toBe(422);
    expect((await h.updateMember(req("PATCH", "/members/nope", { active: false }, "dika"), "nope")).status).toBe(404);
  });
  it("refuses to deactivate the owner", async () => {
    expect((await h.updateMember(req("PATCH", "/members/m-dika", { active: false }, "dika"), "m-dika")).status).toBe(409);
  });
  it("deactivating a member ends their session", async () => {
    await h.updateMember(req("PATCH", "/members/m-sam", { active: false }, "dika"), "m-sam");
    expect((await auth.me(new Request(`${HOST}/api/v1/auth/me`, { headers: { cookie: cookies.sam! } }))).status).toBe(401);
  });
  it("sets credentials: hashes the password, enforces policy, uniqueness and the single owner", async () => {
    const ok = await h.setCredentials(req("PUT", "/members/m-panji/credentials", { username: "Panji", system_role: "viewer", password: "twelve chars ok" }, "dika"), "m-panji");
    expect(ok.status).toBe(200);
    expect(JSON.stringify(await ok.json())).not.toContain("password");
    const row = db.prepare("SELECT username, password_hash FROM member WHERE id = 'm-panji'").get() as { username: string; password_hash: string };
    expect(row.username).toBe("panji");
    expect(await verifyPassword("twelve chars ok", row.password_hash)).toBe(true);
    const audit = db.prepare("SELECT before_json, after_json FROM audit_log WHERE action = 'member.set_credentials'").get() as Record<string, string>;
    expect(JSON.stringify(audit)).not.toContain("scrypt");
    const put = (id: string, b: object) => h.setCredentials(req("PUT", `/members/${id}/credentials`, b, "dika"), id);
    expect((await put("m-panji", { username: "panji", system_role: "viewer", password: "short" })).status).toBe(422);
    expect((await put("m-sam", { username: "panji", system_role: "viewer", password: "twelve chars ok" })).status).toBe(409);
    expect((await put("m-sam", { username: "sam2", system_role: "owner", password: "twelve chars ok" })).status).toBe(409);
    expect((await put("m-dika", { username: "dika", system_role: "viewer", password: "twelve chars ok" })).status).toBe(409);
  });
});

describe("project roles and assignments", () => {
  it("lists and creates roles, rejecting duplicate codes", async () => {
    const body = { code: "editor", name: "Editor", description: "Edits video" };
    expect((await h.createProjectRole(req("POST", "/project-roles", body, "dika"))).status).toBe(201);
    expect((await h.createProjectRole(req("POST", "/project-roles", body, "dika"))).status).toBe(409);
    expect((await h.createProjectRole(req("POST", "/project-roles", { ...body, code: "Bad Code" }, "dika"))).status).toBe(422);
    const list = await (await h.listProjectRoles(req("GET", "/project-roles", undefined, "vie"))).json();
    expect(list.total).toBe(2);
  });
  it("a contributor can propose; new assignments start proposed; a viewer cannot propose", async () => {
    const a = await propose("sam");
    expect(a.status).toBe("proposed");
    expect(a.decided_by).toBeNull();
    expect((await h.proposeAssignment(req("POST", "/role-assignments", { member_id: "m-panji", project_role_id: "r-rec" }, "vie"))).status).toBe(403);
  });
  it("rejects duplicate active proposals, unknown role, inactive member", async () => {
    await propose();
    const p = (b: object) => h.proposeAssignment(req("POST", "/role-assignments", b, "sam"));
    expect((await p({ member_id: "m-panji", project_role_id: "r-rec" })).status).toBe(409);
    expect((await p({ member_id: "m-panji", project_role_id: "nope" })).status).toBe(404);
    db.prepare("UPDATE member SET active = 0 WHERE id = 'm-vie'").run();
    expect((await p({ member_id: "m-vie", project_role_id: "r-rec" })).status).toBe(409);
  });
  it("only the owner confirms, declines, or ends: others get 403 and the row is unchanged", async () => {
    const a = await propose();
    for (const who of ["sam", "vie"]) {
      expect((await h.confirmAssignment(req("POST", `/role-assignments/${a.id}/confirm`, {}, who), a.id)).status).toBe(403);
      expect((await h.declineAssignment(req("POST", `/role-assignments/${a.id}/decline`, {}, who), a.id)).status).toBe(403);
      expect((await h.endAssignment(req("POST", `/role-assignments/${a.id}/end`, {}, who), a.id)).status).toBe(403);
    }
    expect(teamService.listAssignments({ limit: 10, offset: 0 }).items[0]!.status).toBe("proposed");
  });
  it("owner confirms then ends; invalid transitions return 409; unknown id 404", async () => {
    const a = await propose();
    const act = (name: "confirm" | "decline" | "end", id = a.id) =>
      h[`${name}Assignment`](req("POST", `/role-assignments/${id}/${name}`, {}, "dika"), id);
    expect((await act("end")).status).toBe(409); // proposed cannot end
    const confirmed = await act("confirm");
    expect(confirmed.status).toBe(200);
    expect((await confirmed.json()).decided_by).toBe("m-dika");
    expect((await act("confirm")).status).toBe(409);
    expect((await act("decline")).status).toBe(409);
    expect((await (await act("end")).json()).status).toBe("ended");
    expect((await act("end")).status).toBe(409);
    expect((await act("confirm", "nope")).status).toBe(404);
  });
  it("a declined role can be re-proposed as a new row", async () => {
    const a = await propose();
    await h.declineAssignment(req("POST", `/role-assignments/${a.id}/decline`, {}, "dika"), a.id);
    const again = await propose();
    expect(again.id).not.toBe(a.id);
    expect(again.status).toBe("proposed");
  });
  it("filters assignments by member and status", async () => {
    await propose();
    const q = async (qs: string) => (await (await h.listAssignments(req("GET", `/role-assignments?${qs}`, undefined, "vie"))).json()).total;
    expect(await q("member_id=m-panji&status=proposed")).toBe(1);
    expect(await q("status=confirmed")).toBe(0);
    expect((await h.listAssignments(req("GET", "/role-assignments?status=bogus", undefined, "vie"))).status).toBe(422);
  });
});

describe("responsibility", () => {
  const get = async () => (await h.responsibility(req("GET", "/responsibility", undefined, "vie"))).json();
  it("marks proposed roles distinctly and returns no tasks when there are none", async () => {
    await propose();
    const r = await get();
    const panji = r.members.find((m: { id: string }) => m.id === "m-panji");
    expect(panji.roles).toEqual([expect.objectContaining({ role_code: "recording_support", status: "proposed", proposed: true })]);
    expect(r.open_tasks).toEqual([]);
    expect(r.unowned_tasks).toEqual([]);
  });
  it("shows confirmed roles as not proposed and drops ended ones", async () => {
    const a = await propose();
    await h.confirmAssignment(req("POST", `/role-assignments/${a.id}/confirm`, {}, "dika"), a.id);
    let panji = (await get()).members.find((m: { id: string }) => m.id === "m-panji");
    expect(panji.roles[0]).toMatchObject({ status: "confirmed", proposed: false });
    await h.endAssignment(req("POST", `/role-assignments/${a.id}/end`, {}, "dika"), a.id);
    panji = (await get()).members.find((m: { id: string }) => m.id === "m-panji");
    expect(panji.roles).toEqual([]);
  });
  it("lists open tasks and those without a confirmed assignee from the real task table", async () => {
    const insert = db.prepare(
      "INSERT INTO task (id, code, content_id, title, status, assignee_member_id, completed_at, created_at, updated_at) VALUES (?, ?, 'content-ci-0001', ?, ?, ?, ?, 'x', 'x')",
    );
    const ins = { run: (id: string, code: string, title: string, status: string, who: string | null) =>
      insert.run(id, code, title, status, who, status === "done" ? "x" : null) };
    ins.run("t1", "TK-1", "Unassigned", "todo", null);
    ins.run("t2", "TK-2", "Proposed assignee", "in_progress", "m-panji");
    ins.run("t3", "TK-3", "Done", "done", null);
    const a = await propose();
    ins.run("t4", "TK-4", "Confirmed assignee", "review", "m-sam");
    db.prepare(
      `INSERT INTO role_assignment (id, member_id, project_role_id, status, proposed_by, proposed_at, decided_by, decided_at)
       VALUES ('ra-x', 'm-sam', 'r-rec', 'confirmed', 'm-dika', 'x', 'm-dika', 'x')`,
    ).run();
    const r = await get();
    expect(r.open_tasks.map((t: { code: string }) => t.code).sort()).toEqual(["TK-1", "TK-2", "TK-4"]);
    expect(r.unowned_tasks.map((t: { code: string }) => t.code).sort()).toEqual(["TK-1", "TK-2"]);
    expect(r.members.find((m: { id: string }) => m.id === "m-panji").open_tasks).toHaveLength(1);
    expect(a.status).toBe("proposed");
  });
});
