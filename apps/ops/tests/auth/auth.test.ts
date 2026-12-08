import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LoginLimiter } from "@/infra/auth/ratelimit";
import { can, permissionsFor } from "@/infra/auth/permissions";
import { hashPassword, verifyPassword } from "@/infra/auth/password";
import type { Db } from "@/infra/db/connection";
import { createAuthHandlers } from "@/infra/http/auth-handlers";
import { createGuard } from "@/infra/http/guard";
import { createLogger } from "@/infra/logger";
import { ABSOLUTE_TIMEOUT_MS, createAuthService, createOwner, IDLE_TIMEOUT_MS } from "@/services/auth";
import { createTestDb } from "../helpers/db";

const PASSWORD = "correct horse battery";
const HOST = "http://127.0.0.1:3100";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
});

let db: Db;
let now: number;
let logs: string[];
let seq: number;
let h: ReturnType<typeof createAuthHandlers>;
let guard: ReturnType<typeof createGuard>;

const clock = { now: () => new Date(now) };
const ids = { next: () => `id-${++seq}` };

function addMember(username: string, role: "owner" | "contributor" | "viewer", active = 1) {
  db.prepare(
    `INSERT INTO member (id, display_name, username, password_hash, system_role, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'x', 'x')`,
  ).run(`m-${username}`, username, username, hash, role, active);
}

beforeEach(() => {
  db = createTestDb();
  now = Date.parse("2030-01-01T00:00:00Z");
  seq = 0;
  logs = [];
  const logger = createLogger({ level: "debug", write: (l) => logs.push(l) });
  const auth = createAuthService({ db, clock, ids, logger, limiter: new LoginLimiter(clock) });
  guard = createGuard(auth);
  h = createAuthHandlers({ auth, guard, logger, ids });
  addMember("dika", "owner");
  addMember("sam", "contributor");
  addMember("vie", "viewer");
});

function post(path: string, body: unknown, init: { cookie?: string; origin?: string | null; type?: string; url?: string } = {}) {
  const headers: Record<string, string> = { "content-type": init.type ?? "application/json", host: "127.0.0.1:3100" };
  if (init.origin !== null) headers.origin = init.origin ?? HOST;
  if (init.cookie) headers.cookie = init.cookie;
  return new Request(init.url ?? `${HOST}/api/v1${path}`, { method: "POST", headers, body: JSON.stringify(body) });
}
const login = (u: string, p: string, init = {}) => h.login(post("/auth/login", { username: u, password: p }, init));
const cookieOf = (res: Response) => res.headers.get("set-cookie")!.split(";")[0]!;
const me = (cookie?: string) =>
  h.me(new Request(`${HOST}/api/v1/auth/me`, { headers: cookie ? { cookie } : {} }));

describe("password hashing", () => {
  it("verifies the right password only and salts each hash", async () => {
    const other = await hashPassword(PASSWORD);
    expect(other).not.toBe(hash);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(await verifyPassword("wrong password!!", hash)).toBe(false);
    expect(await verifyPassword(PASSWORD, "garbage")).toBe(false);
  });
});

describe("login", () => {
  it("returns the same 401 for unknown user, wrong password, and inactive member", async () => {
    addMember("gone", "viewer", 0);
    const bodies = [];
    for (const [u, p] of [["nobody", PASSWORD], ["dika", "wrong password!!"], ["gone", PASSWORD]] as const) {
      const res = await login(u, p);
      expect(res.status).toBe(401);
      const b = await res.json();
      bodies.push(b.error.message);
      expect(b.error.code).toBe("UNAUTHENTICATED");
    }
    expect(new Set(bodies).size).toBe(1);
  });

  it("returns 429 on the sixth failure within 15 minutes, and resets after the window", async () => {
    for (let i = 0; i < 5; i++) expect((await login("dika", "bad password!!")).status).toBe(401);
    expect((await login("dika", "bad password!!")).status).toBe(429);
    expect((await login("dika", PASSWORD)).status).toBe(429); // even the right password
    now += 15 * 60_000 + 1;
    expect((await login("dika", PASSWORD)).status).toBe(200);
  });

  it("sets an HttpOnly, SameSite=Lax cookie, Secure only on HTTPS", async () => {
    const http = (await login("dika", PASSWORD)).headers.get("set-cookie")!;
    expect(http).toMatch(/HttpOnly/);
    expect(http).toMatch(/SameSite=Lax/);
    expect(http).not.toMatch(/Secure/);
    const req = new Request("https://ops.example/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://ops.example", host: "ops.example" },
      body: JSON.stringify({ username: "dika", password: PASSWORD }),
    });
    expect((await h.login(req)).headers.get("set-cookie")).toMatch(/; Secure/);
  });

  it("rejects non-JSON content type, missing or foreign origin, bad body", async () => {
    expect((await login("dika", PASSWORD, { type: "text/plain" })).status).toBe(400);
    expect((await login("dika", PASSWORD, { origin: null })).status).toBe(400);
    expect((await login("dika", PASSWORD, { origin: "http://evil.example" })).status).toBe(400);
    expect((await h.login(post("/auth/login", { username: "dika" }))).status).toBe(422);
    const bad = new Request(`${HOST}/api/v1/auth/login`, {
      method: "POST", headers: { "content-type": "application/json", origin: HOST, host: "127.0.0.1:3100" }, body: "{nope",
    });
    expect((await h.login(bad)).status).toBe(400);
  });

  it("stores only the SHA-256 of the token and logs no password or token", async () => {
    const res = await login("dika", PASSWORD);
    const token = cookieOf(res).split("=")[1]!;
    const stored = db.prepare("SELECT token_hash FROM session").get() as { token_hash: string };
    expect(stored.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.token_hash).not.toBe(token);
    await login("dika", "bad password!!");
    await h.logout(post("/auth/logout", {}, { cookie: cookieOf(res) }));
    const all = logs.join("\n");
    expect(all).not.toContain(PASSWORD);
    expect(all).not.toContain("bad password!!");
    expect(all).not.toContain(token);
    expect(all).toContain("auth.login.ok");
  });
});

describe("sessions", () => {
  it("returns member, role and permissions for a valid session, 401 without one", async () => {
    const cookie = cookieOf(await login("sam", PASSWORD));
    const b = await (await me(cookie)).json();
    expect(b.system_role).toBe("contributor");
    expect(b.permissions).toEqual(permissionsFor("contributor"));
    expect((await me()).status).toBe(401);
    expect((await me("ops_session=forged")).status).toBe(401);
  });

  it("expires after 8 h idle, but activity extends the idle window", async () => {
    const cookie = cookieOf(await login("dika", PASSWORD));
    now += IDLE_TIMEOUT_MS - 1000;
    expect((await me(cookie)).status).toBe(200);
    now += IDLE_TIMEOUT_MS - 1000;
    expect((await me(cookie)).status).toBe(200);
    now += IDLE_TIMEOUT_MS;
    expect((await me(cookie)).status).toBe(401);
  });

  it("expires 7 days after login even when active", async () => {
    const cookie = cookieOf(await login("dika", PASSWORD));
    const step = IDLE_TIMEOUT_MS - 1000;
    for (let t = 0; t + step < ABSOLUTE_TIMEOUT_MS; t += step) {
      now += step;
      expect((await me(cookie)).status).toBe(200);
    }
    now = Date.parse("2030-01-01T00:00:00Z") + ABSOLUTE_TIMEOUT_MS;
    expect((await me(cookie)).status).toBe(401);
  });

  it("logout revokes the session and clears the cookie", async () => {
    const cookie = cookieOf(await login("dika", PASSWORD));
    const out = await h.logout(post("/auth/logout", {}, { cookie }));
    expect(out.status).toBe(200);
    expect(out.headers.get("set-cookie")).toMatch(/Max-Age=0/);
    expect((await me(cookie)).status).toBe(401);
    expect((await h.logout(post("/auth/logout", {}, { cookie }))).status).toBe(401);
  });

  it("rejects a session whose member was deactivated", async () => {
    const cookie = cookieOf(await login("sam", PASSWORD));
    db.prepare("UPDATE member SET active = 0 WHERE username = 'sam'").run();
    expect((await me(cookie)).status).toBe(401);
  });

  it("logout needs same-origin JSON like any mutation", async () => {
    const cookie = cookieOf(await login("dika", PASSWORD));
    expect((await h.logout(post("/auth/logout", {}, { cookie, origin: "http://evil.example" }))).status).toBe(400);
  });
});

describe("permission policy and requirePermission", () => {
  it("matches design.md section 9 for sample permissions", () => {
    expect(can("viewer", "read")).toBe(true);
    expect(can("viewer", "content.write")).toBe(false);
    expect(can("contributor", "content.write")).toBe(true);
    expect(can("contributor", "content.approve")).toBe(false);
    expect(can("contributor", "claim.verify")).toBe(false);
    expect(can("contributor", "canon.request")).toBe(true);
    expect(can("owner", "content.approve")).toBe(true);
    expect(can("owner", "audit.read")).toBe(true);
    expect(can("contributor", "audit.read")).toBe(false);
  });

  it("returns 401 without a session and 403 for a role lacking the permission", async () => {
    const owner = (await login("dika", PASSWORD).then(cookieOf)) as string;
    const viewer = (await login("vie", PASSWORD).then(cookieOf)) as string;
    const req = (cookie?: string) =>
      new Request(`${HOST}/api/v1/x`, { headers: cookie ? { cookie } : {} });
    expect(() => guard.requirePermission(req(), "read", "c")).toThrowError(/Authentication required/);
    expect(guard.requirePermission(req(owner), "content.approve", "c").systemRole).toBe("owner");
    expect(() => guard.requirePermission(req(viewer), "content.write", "c")).toThrowError(/permission/);
    expect(guard.requirePermission(req(viewer), "read", "c").memberId).toBe("m-vie");
  });
});

describe("createOwner (seed:owner core)", () => {
  const empty = () => {
    const d = createTestDb();
    return { db: d, clock, ids };
  };

  it("refuses a short password", async () => {
    await expect(createOwner(empty(), { username: "boss", displayName: "Boss", password: "short" })).rejects.toThrow(/at least 12/);
  });

  it("creates one owner that can log in, writes an audit row, and refuses a second owner", async () => {
    const d = empty();
    await createOwner(d, { username: "Boss", displayName: "Boss", password: "twelve chars ok" });
    const row = d.db.prepare("SELECT username, password_hash FROM member").get() as { username: string; password_hash: string };
    expect(row.username).toBe("boss");
    expect(row.password_hash).not.toContain("twelve");
    expect(await verifyPassword("twelve chars ok", row.password_hash)).toBe(true);
    expect((d.db.prepare("SELECT count(*) c FROM audit_log").get() as { c: number }).c).toBe(1);
    await expect(createOwner(d, { username: "other", displayName: "O", password: "another long pass" })).rejects.toThrow(/owner already exists/);
  });
});
