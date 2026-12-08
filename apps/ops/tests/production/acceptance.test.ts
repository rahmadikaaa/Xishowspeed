import { describe, expect, it } from "vitest";
import { seedFirstVideo } from "@/infra/db/seed";
import { CI1, setupApp } from "../helpers/app";

const app = setupApp();
const j = async (r: Response | Promise<Response>) => (await r).json();

describe("MVP acceptance: the first-video workflow (API level)", () => {
  it("runs from the debut workspace to owner approval", async () => {
    // Bootstrap: seed the project, canon, CI-0001 checklist, and Dika's confirmed owner role.
    let n = 0;
    seedFirstVideo(app.db, { clock: { now: () => new Date("2030-01-01T00:00:00Z") }, ids: { next: () => `seed-${++n}` } });

    // Open CI-0001, read the brief, script and storyboard material.
    const item = await j(app.content.get(app.req("GET", `/content/${CI1}`, undefined, "dika"), CI1));
    expect(item).toMatchObject({ code: "CI-0001", status: "in_production", owner_member_id: "m-dika" });
    const creative = await j(app.creative.list(app.req("GET", `/content/${CI1}/creative`, undefined, "dika"), CI1));
    expect(creative.items.filter((c: { kind: string }) => c.kind === "scene")).toHaveLength(6);
    expect(creative.items.find((c: { kind: string }) => c.kind === "script")).toMatchObject({ status: "approved" });
    await j(app.creative.create(app.req("POST", `/content/${CI1}/creative`, { kind: "storyboard", title: "Storyboard scene 1", body: "Shot 1..." }, "sam"), CI1));

    // Production tasks: the seeded checklist is not duplicated, extra tasks carry Gantt data and go to the owner.
    expect(await j(app.task.generateChecklist(app.req("POST", "/tasks/debut-checklist", { content_id: CI1 }, "sam")))).toMatchObject({ created: 0, existing: 10 });
    const edit = await j(app.task.create(app.req("POST", "/tasks", {
      content_id: CI1, title: "Render final", assignee_member_id: "m-dika", start_date: "2030-03-01", due_date: "2030-03-05", priority: "high" }, "sam")));
    expect(edit).toMatchObject({ duration_days: 5 });
    const all = await j(app.task.list(app.req("GET", `/tasks?content_id=${CI1}`, undefined, "dika")));
    expect(all.total).toBe(11);

    // Assets: an AI visual needs its disclosure.
    expect((await app.asset.create(app.req("POST", "/assets", { content_id: CI1, name: "Raja Ampat", asset_type: "ai_visual", location: "D:/ai/raja-ampat.png", ai_generated: true }, "sam"))).status).toBe(422);
    expect((await app.asset.create(app.req("POST", "/assets", { content_id: CI1, name: "Raja Ampat", asset_type: "ai_visual", location: "D:/ai/raja-ampat.png", ai_generated: true, disclosure_note: "Visual AI" }, "sam"))).status).toBe(201);

    // Progress: every task done.
    for (const t of all.items as { id: string; row_version: number }[]) {
      expect((await app.task.setStatus(app.req("POST", `/tasks/${t.id}/status`, { status: "done", expected_version: t.row_version }, "sam"), t.id)).status).toBe(200);
    }

    // Review: submit, a revision loop, resubmit, approve. Only the owner approves.
    expect((await app.content.transition(app.req("POST", `/content/${CI1}/transition`, { to: "review", expected_version: 1 }, "sam"), CI1)).status).toBe(200);
    const rev = await j(app.review.requestRevision(app.req("POST", `/content/${CI1}/review/revisions`, { note: "Perlambat ending" }, "dika"), CI1));
    await app.review.completeRevision(app.req("POST", `/content/${CI1}/review/revisions/complete`, { request_id: rev.open_revisions[0].id }, "sam"), CI1);
    const v = (await j(app.content.get(app.req("GET", `/content/${CI1}`, undefined, "dika"), CI1))).row_version;
    expect((await app.content.transition(app.req("POST", `/content/${CI1}/transition`, { to: "review", expected_version: v }, "sam"), CI1)).status).toBe(200);
    expect((await app.content.transition(app.req("POST", `/content/${CI1}/transition`, { to: "approved", expected_version: v + 1 }, "sam"), CI1)).status).toBe(403);
    expect((await app.content.transition(app.req("POST", `/content/${CI1}/transition`, { to: "approved", expected_version: v + 1 }, "dika"), CI1)).status).toBe(200);

    const final = await j(app.review.get(app.req("GET", `/content/${CI1}/review`, undefined, "vie"), CI1));
    expect(final.status).toBe("approved");
    expect(final.approval).toMatchObject({ actor_member_id: "m-dika" });
    expect(final.events.map((e: { kind: string }) => e.kind)).toEqual(
      ["submitted", "revision_requested", "revision_completed", "submitted", "approved"]);

    // Nothing was lost: canon untouched, every mutation audited.
    expect(app.db.prepare("SELECT COUNT(*) n FROM canon_item WHERE locked = 1").get()).toEqual({ n: 14 });
    expect(app.db.prepare("SELECT COUNT(*) n FROM audit_log").get()).toMatchObject({ n: expect.any(Number) });
    expect(app.db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action LIKE 'task.%'").get()).toEqual({ n: 13 });
  });
});
