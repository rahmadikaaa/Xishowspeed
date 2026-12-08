import { describe, expect, it } from "vitest";
import { CI1, setupApp } from "../helpers/app";

const app = setupApp();
const j = async (r: Response | Promise<Response>) => (await r).json();
const audits = (action: string) => (app.db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = ?").get(action) as { n: number }).n;

describe("T-08 creative workspace", () => {
  const add = (body: unknown, as = "sam") => app.creative.create(app.req("POST", `/content/${CI1}/creative`, body, as), CI1);
  const patch = (id: string, body: unknown, as = "sam") => app.creative.update(app.req("PATCH", `/creative/${id}`, body, as), id);
  const approve = (id: string, as = "dika") => app.creative.approve(app.req("POST", `/creative/${id}/approve`, {}, as), id);

  it("creates, lists, and edits items; viewers read but cannot write", async () => {
    const res = await add({ kind: "script", title: "Naskah", body: "draft text" });
    expect(res.status).toBe(201);
    const item = await res.json();
    expect(item).toMatchObject({ status: "draft", kind: "script", scene_no: null });
    expect((await add({ kind: "script", title: "x" }, "vie")).status).toBe(403);
    expect((await j(patch(item.id, { expected_version: 1, body: "v2", status: "proposed" }))).status).toBe("proposed");
    const list = await j(app.creative.list(app.req("GET", `/content/${CI1}/creative`, undefined, "vie"), CI1));
    expect(list.total).toBe(1);
    expect((await patch(item.id, { expected_version: 1, body: "stale" })).status).toBe(409);
    expect(audits("creative.create")).toBe(1);
    expect(audits("creative.update")).toBe(1);
  });

  it("organizes the six-scene breakdown: one item per scene number, 1 to 6 only, reorderable", async () => {
    const s1 = await j(add({ kind: "scene", scene_no: 1, title: "Opening" }));
    expect((await add({ kind: "scene", scene_no: 1, title: "Dup" })).status).toBe(409);
    expect((await add({ kind: "scene", scene_no: 7, title: "Bad" })).status).toBe(422);
    expect((await add({ kind: "scene", title: "No number" })).status).toBe(422);
    expect((await add({ kind: "script", scene_no: 2, title: "Wrong" })).status).toBe(422);
    expect((await j(patch(s1.id, { expected_version: 1, position: 5 }))).position).toBe(5);
  });

  it("references need a URL or text and keep the reference status; URLs must be http(s)", async () => {
    expect((await add({ kind: "reference", title: "R" })).status).toBe(422);
    expect((await add({ kind: "reference", title: "R", url: "javascript:alert(1)" })).status).toBe(422);
    expect(await j(add({ kind: "reference", title: "R", url: "https://example.com/a" }))).toMatchObject({ status: "reference" });
    expect(await j(add({ kind: "reference", title: "Text ref", body: "see notes" }))).toMatchObject({ status: "reference" });
  });

  it("only the owner approves; approved text is read-only but can be reordered; status cannot be set to approved by edit", async () => {
    const item = await j(add({ kind: "script", title: "Naskah", body: "final" }));
    expect((await patch(item.id, { expected_version: 1, status: "approved" })).status).toBe(422);
    expect((await approve(item.id, "sam")).status).toBe(403);
    expect(await j(approve(item.id))).toMatchObject({ status: "approved", approved_by: "m-dika" });
    expect((await approve(item.id)).status).toBe(409);
    expect((await patch(item.id, { expected_version: 2, body: "changed" })).status).toBe(409);
    expect((await patch(item.id, { expected_version: 2, status: "draft" })).status).toBe(409);
    expect((await patch(item.id, { expected_version: 2, position: 9 })).status).toBe(200);
    expect(() => app.db.prepare("UPDATE creative_item SET body = 'raw' WHERE id = ?").run(item.id)).toThrow(/LOCKED_CREATIVE_ITEM/);
    expect(audits("creative.approve")).toBe(1);
  });

  it("never writes canon", async () => {
    const before = app.db.prepare("SELECT COUNT(*) n FROM canon_item").get();
    await add({ kind: "script", title: "x" });
    expect(app.db.prepare("SELECT COUNT(*) n FROM canon_item").get()).toEqual(before);
  });
});

describe("T-09 production tasks", () => {
  const add = (body: unknown, as = "sam") => app.task.create(app.req("POST", "/tasks", { content_id: CI1, ...(body as object) }, as));
  const status = (id: string, body: unknown, as = "sam") => app.task.setStatus(app.req("POST", `/tasks/${id}/status`, body, as), id);
  const confirmRole = (member: string) => {
    app.db.prepare("INSERT OR IGNORE INTO project_role (id, code, name, description) VALUES ('r1', 'rec', 'Rec', 'x')").run();
    app.db.prepare(
      `INSERT INTO role_assignment (id, member_id, project_role_id, status, proposed_by, proposed_at, decided_by, decided_at)
       VALUES (?, ?, 'r1', 'confirmed', 'm-dika', 'x', 'm-dika', 'x')`,
    ).run(`ra-${member}`, member);
  };

  it("creates and updates tasks with timeline data: dates, duration, milestone, dependencies", async () => {
    const a = await j(add({ title: "A", start_date: "2030-02-01", due_date: "2030-02-03" }));
    expect(a).toMatchObject({ code: "TK-0001", status: "todo", priority: "medium", duration_days: 3, depends_on: [], is_milestone: false });
    const b = await j(add({ title: "B", due_date: "2030-02-10", is_milestone: true, depends_on: [a.id] }));
    expect(b).toMatchObject({ duration_days: 1, is_milestone: true, depends_on: [a.id] });
    const upd = await j(app.task.update(app.req("PATCH", `/tasks/${b.id}`, { expected_version: 1, priority: "high", depends_on: [] }, "sam"), b.id));
    expect(upd).toMatchObject({ priority: "high", depends_on: [], row_version: 2 });
    const list = await j(app.task.list(app.req("GET", `/tasks?content_id=${CI1}`, undefined, "vie")));
    expect(list.total).toBe(2);
    expect((await add({ title: "bad", start_date: "2030-03-02", due_date: "2030-03-01" })).status).toBe(422);
    expect((await add({ title: "bad", due_date: "2030-02-31x" })).status).toBe(422);
    expect((await add({ title: "x" }, "vie")).status).toBe(403);
    expect(audits("task.create")).toBe(2);
  });

  it("rejects dependency loops, self dependencies, and tasks from another content item", async () => {
    const a = await j(add({ title: "A" }));
    const b = await j(add({ title: "B", depends_on: [a.id] }));
    const loop = await app.task.update(app.req("PATCH", `/tasks/${a.id}`, { expected_version: 1, depends_on: [b.id] }, "sam"), a.id);
    expect(loop.status).toBe(422);
    const self = await app.task.update(app.req("PATCH", `/tasks/${a.id}`, { expected_version: 1, depends_on: [a.id] }, "sam"), a.id);
    expect(self.status).toBe(422);
    const other = await j(app.content.create(app.req("POST", "/content", { title: "O", content_type: "short" }, "dika")));
    const foreign = await app.task.create(app.req("POST", "/tasks", { content_id: other.id, title: "F", depends_on: [a.id] }, "sam"));
    expect(foreign.status).toBe(422);
  });

  it("assigns only members with a confirmed role; unassigned is allowed", async () => {
    expect((await add({ title: "U" })).status).toBe(201);
    expect((await add({ title: "A", assignee_member_id: "m-sam" })).status).toBe(409);
    confirmRole("m-sam");
    expect(await j(add({ title: "A", assignee_member_id: "m-sam" }))).toMatchObject({ assignee_member_id: "m-sam" });
  });

  it("blocked needs a reason; done records the completion time and reopening clears it", async () => {
    const t = await j(add({ title: "T" }));
    expect((await status(t.id, { status: "blocked", expected_version: 1 })).status).toBe(422);
    expect((await status(t.id, { status: "blocked", blocked_reason: "  ", expected_version: 1 })).status).toBe(422);
    const blocked = await j(status(t.id, { status: "blocked", blocked_reason: "Waiting for footage", expected_version: 1 }));
    expect(blocked).toMatchObject({ status: "blocked", blocked_reason: "Waiting for footage", completed_at: null });
    const done = await j(status(t.id, { status: "done", expected_version: 2 }));
    expect(done).toMatchObject({ status: "done", blocked_reason: null, completed_at: "2030-01-01T00:00:00.000Z" });
    expect(await j(status(t.id, { status: "in_progress", expected_version: 3 }))).toMatchObject({ completed_at: null });
    expect((await status(t.id, { status: "nope", expected_version: 4 })).status).toBe(422);
    expect((await status(t.id, { status: "todo", expected_version: 1 })).status).toBe(409);
  });

  it("generates the debut checklist once: running it twice creates no duplicates", async () => {
    const gen = () => j(app.task.generateChecklist(app.req("POST", "/tasks/debut-checklist", { content_id: CI1 }, "sam")));
    expect(await gen()).toMatchObject({ created: 10, existing: 0 });
    expect(await gen()).toMatchObject({ created: 0, existing: 10 });
    expect(app.db.prepare("SELECT COUNT(*) n FROM task").get()).toEqual({ n: 10 });
    const other = await j(app.content.create(app.req("POST", "/content", { title: "O", content_type: "short" }, "dika")));
    const res = await app.task.generateChecklist(app.req("POST", "/tasks/debut-checklist", { content_id: other.id }, "sam"));
    expect(res.status).toBe(422);
  });
});

describe("T-10 asset registry", () => {
  const add = (body: unknown, as = "sam") =>
    app.asset.create(app.req("POST", "/assets", { content_id: CI1, name: "Clip", asset_type: "video", location: "D:/footage/a.mp4", ...(body as object) }, as));

  it("registers, lists, filters, and updates assets linked to the debut video; records are audited", async () => {
    const a = await j(add({}));
    expect(a).toMatchObject({ code: "AS-0001", content_id: CI1, ai_generated: false, location: "D:/footage/a.mp4" });
    await add({ name: "Link", asset_type: "external_reference", location: "https://example.com/ref" });
    const list = await j(app.asset.list(app.req("GET", `/assets?content_id=${CI1}&asset_type=video`, undefined, "vie")));
    expect(list.items.map((i: { code: string }) => i.code)).toEqual(["AS-0001"]);
    const up = await j(app.asset.update(app.req("PATCH", `/assets/${a.id}`, { expected_version: 1, name: "Renamed" }, "sam"), a.id));
    expect(up).toMatchObject({ name: "Renamed", row_version: 2 });
    expect((await add({}, "vie")).status).toBe(403);
    expect((await add({ content_id: "ghost" })).status).toBe(404);
    expect(audits("asset.create")).toBe(2);
    expect(audits("asset.update")).toBe(1);
  });

  it("AI-generated assets need a disclosure note, and AI visuals must be marked AI-generated", async () => {
    expect((await add({ ai_generated: true })).status).toBe(422);
    expect((await add({ ai_generated: true, disclosure_note: "  " })).status).toBe(422);
    expect((await add({ asset_type: "ai_visual" })).status).toBe(422);
    const ok = await j(add({ asset_type: "ai_visual", ai_generated: true, disclosure_note: "Raja Ampat, made with AI" }));
    expect(ok).toMatchObject({ ai_generated: true, disclosure_note: "Raja Ampat, made with AI" });
    const drop = await app.asset.update(app.req("PATCH", `/assets/${ok.id}`, { expected_version: 1, disclosure_note: null }, "sam"), ok.id);
    expect(drop.status).toBe(422);
  });
});

describe("T-11 review and approval", () => {
  const move = (to: string, v: number, as = "dika") =>
    app.content.transition(app.req("POST", `/content/${CI1}/transition`, { to, expected_version: v }, as), CI1);
  const review = () => j(app.review.get(app.req("GET", `/content/${CI1}/review`, undefined, "vie"), CI1));
  const note = (n: string, as = "dika") => app.review.addNote(app.req("POST", `/content/${CI1}/review/notes`, { note: n }, as), CI1);
  const revise = (n: string, as = "dika") => app.review.requestRevision(app.req("POST", `/content/${CI1}/review/revisions`, { note: n }, as), CI1);
  const complete = (id: string, as = "sam") =>
    app.review.completeRevision(app.req("POST", `/content/${CI1}/review/revisions/complete`, { request_id: id }, as), CI1);

  it("submitting records history; notes need review status", async () => {
    expect((await note("too early")).status).toBe(409);
    expect((await move("review", 1, "sam")).status).toBe(200);
    expect((await note("Looks good")).status).toBe(201);
    expect((await note("x", "vie")).status).toBe(403);
    const r = await review();
    expect(r.events.map((e: { kind: string }) => e.kind)).toEqual(["submitted", "note"]);
    expect(r.events[1]).toMatchObject({ note: "Looks good", actor_member_id: "m-dika", actor_name: "dika" });
  });

  it("a revision request sends the item back; it must be completed before resubmitting", async () => {
    await move("review", 1, "sam");
    const res = await revise("Fix the ending");
    const r = await res.json();
    expect(r.status).toBe("in_production");
    expect(r.open_revisions).toHaveLength(1);
    const reqId = r.open_revisions[0].id;
    expect((await move("review", 3, "sam")).status).toBe(409);
    expect((await complete("nope")).status).toBe(404);
    expect((await complete(reqId)).status).toBe(200);
    expect((await complete(reqId)).status).toBe(409);
    expect((await review()).open_revisions).toEqual([]);
    expect((await move("review", 3, "sam")).status).toBe(200);
    expect((await review()).events.map((e: { kind: string }) => e.kind)).toEqual(
      ["submitted", "revision_requested", "revision_completed", "submitted"]);
  });

  it("only the owner approves; approval stores reviewer and time and history is kept", async () => {
    await move("review", 1, "sam");
    expect((await move("approved", 2, "sam")).status).toBe(403);
    expect((await move("approved", 2)).status).toBe(200);
    const r = await review();
    expect(r.approval).toMatchObject({ kind: "approved", actor_member_id: "m-dika", at: "2030-01-01T00:00:00.000Z" });
    expect(() => app.db.prepare("DELETE FROM review_event").run()).toThrow(/REVIEW_APPEND_ONLY/);
  });

  it("editing approved content, or adding creative material to it, sends it back to review", async () => {
    await move("review", 1, "sam");
    await move("approved", 2);
    const upd = await j(app.content.update(app.req("PATCH", `/content/${CI1}`, { expected_version: 3, description: "edited" }, "dika"), CI1));
    expect(upd.status).toBe("review");
    await move("approved", upd.row_version);
    const c = await app.creative.create(app.req("POST", `/content/${CI1}/creative`, { kind: "production_note", title: "n" }, "sam"), CI1);
    expect(c.status).toBe(201);
    expect((await review()).status).toBe("review");
    expect((await review()).events.filter((e: { kind: string }) => e.kind === "reopened")).toHaveLength(2);
  });
});
