import { describe, expect, it } from "vitest";
import { parseWorkflowMarkdown, validateWorkflow, type WorkflowNode } from "@/domain/workflow";
import { CI1, setupApp } from "../helpers/app";
const app = setupApp();
const j = async (r: Response | Promise<Response>) => (await r).json();
const MD = `# Debut flow
- [task] Tulis naskah (id: naskah)
- [task] Siapkan musik (id: musik)
- [approval] Setujui naskah (id: setuju; after: naskah)
- [milestone] Siap rekam (id: siap; after: setuju, musik)
`;
const node = (key: string, after: string[] = [], type: WorkflowNode["type"] = "task"): WorkflowNode => ({ key, type, title: key, after, x: 0, y: 0 });
const generate = (id: string, body: unknown = { confirm: true }) => app.workflow.generate(app.req("POST", `/workflows/${id}/generate`, body, "sam"), id);
const save = (nodes: WorkflowNode[], name = "Debut flow", as = "sam") =>
  j(app.workflow.save(app.req("POST", "/workflows", { content_id: CI1, name, nodes }, as)));
describe("workflow domain", () => {
  it("parses Markdown into nodes, with parallel starts and joins", () => {
    const r = parseWorkflowMarkdown(MD);
    expect(r.name).toBe("Debut flow");
    expect(r.nodes.map((n) => [n.key, n.type, n.after])).toEqual([
      ["naskah", "task", []], ["musik", "task", []], ["setuju", "approval", ["naskah"]], ["siap", "milestone", ["setuju", "musik"]],
    ]);
    expect(validateWorkflow(r.nodes)).toEqual([]);
  });
  it("derives keys from titles and ignores other lines", () => {
    expect(parseWorkflowMarkdown("intro\n- [x] Edit video\n").nodes.map((n) => n.key)).toEqual(["edit-video"]);
  });
  it("reports missing, self, duplicate and circular dependencies", () => {
    expect(validateWorkflow([node("a", ["zzz"])]).join()).toMatch(/tidak ada/);
    expect(validateWorkflow([node("a", ["a"])]).join()).toMatch(/dirinya sendiri/);
    expect(validateWorkflow([node("a"), node("a")]).join()).toMatch(/lebih dari sekali/);
    expect(validateWorkflow([node("a", ["c"]), node("b", ["a"]), node("c", ["b"]), node("d")]).join()).toMatch(/melingkar pada: a, b, c\./);
  });
});
describe("workflow API", () => {
  it("rejects invalid definitions and viewers, and needs confirmation to generate", async () => {
    const bad = await app.workflow.save(app.req("POST", "/workflows", { content_id: CI1, name: "X", nodes: [node("a", ["b"])] }, "sam"));
    expect(bad.status).toBe(422);
    expect((await app.workflow.save(app.req("POST", "/workflows", { content_id: CI1, name: "X", nodes: [node("a")] }, "vie"))).status).toBe(403);
    const w = await save([node("a")]);
    expect((await generate(w.id, {})).status).toBe(422);
    expect((await generate(w.id, { confirm: false })).status).toBe(422);
    expect((await app.task.list(app.req("GET", `/tasks?content_id=${CI1}`, undefined, "sam")).then(j)).total).toBe(0);
  });
  it("markdown and builder input give the same saved structure", async () => {
    const parsed = parseWorkflowMarkdown(MD);
    const a = await save(parsed.nodes, "A");
    const b = await save(parsed.nodes.map((n) => ({ ...n })), "B"); // what the builder would post
    expect(a.nodes).toEqual(b.nodes);
  });
  it("generates tasks and dependencies once, and never touches existing tasks", async () => {
    const w = await save(parseWorkflowMarkdown(MD).nodes);
    expect(w.plan.map((p: { action: string }) => p.action)).toEqual(["create", "create", "create", "create"]);
    expect(await j(generate(w.id))).toEqual({ created: 4, existing: 0 });
    const list = async () => (await j(app.task.list(app.req("GET", `/tasks?content_id=${CI1}`, undefined, "sam")))).items as
      { id: string; title: string; is_milestone: boolean; depends_on: string[]; status: string; row_version: number }[];
    let tasks = await list();
    const t = Object.fromEntries(tasks.map((x) => [x.title, x]));
    expect(Object.keys(t).sort()).toEqual(["Persetujuan: Setujui naskah", "Siap rekam", "Siapkan musik", "Tulis naskah"]);
    expect(t["Siap rekam"]).toMatchObject({ is_milestone: true });
    expect(t["Siap rekam"]!.depends_on.sort()).toEqual([t["Persetujuan: Setujui naskah"]!.id, t["Siapkan musik"]!.id].sort());
    expect(t["Tulis naskah"]!.depends_on).toEqual([]);
    // Manual progress, then re-import (same Markdown, with one extra node) and generate again.
    await app.task.setStatus(app.req("POST", "/tasks/x/status", { status: "in_progress", expected_version: 1 }, "sam"), t["Tulis naskah"]!.id);
    await app.task.update(app.req("PATCH", "/tasks/x", { title: "Naskah (diedit)", expected_version: 2 }, "sam"), t["Tulis naskah"]!.id);
    const again = await save(parseWorkflowMarkdown(MD + "- Render (id: render; after: siap)\n").nodes);
    expect(again.id).toBe(w.id);
    expect(again.plan.map((p: { action: string }) => p.action)).toEqual(["exists", "exists", "exists", "exists", "create"]);
    expect(await j(generate(w.id))).toEqual({ created: 1, existing: 4 });
    expect(await j(generate(w.id))).toEqual({ created: 0, existing: 5 });
    tasks = await list();
    expect(tasks).toHaveLength(5);
    expect(tasks.find((x) => x.id === t["Tulis naskah"]!.id)).toMatchObject({ title: "Naskah (diedit)", status: "in_progress", row_version: 3 });
    expect(tasks.find((x) => x.title === "Render")!.depends_on).toEqual([t["Siap rekam"]!.id]);
  });
  it("keeps tasks when a node is removed from the definition", async () => {
    const w = await save([node("a"), node("b", ["a"])]);
    await j(generate(w.id));
    await save([node("a")]);
    await j(generate(w.id));
    expect((await j(app.task.list(app.req("GET", `/tasks?content_id=${CI1}`, undefined, "sam")))).total).toBe(2);
  });
});
