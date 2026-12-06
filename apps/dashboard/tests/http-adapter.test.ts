import { describe, expect, it } from "vitest";
import { createHttpAdapter } from "@/data/http-adapter";
import { AdapterError } from "@/data/errors";
import { runReadPortContract } from "./helpers/readPortContract";
import { BASE, fakeFetch, type Call } from "./helpers/fake-core";

const make = (calls: Call[] = [], extra = {}, fetchFn = fakeFetch(calls, extra)) => createHttpAdapter({ baseUrl: BASE, fetchFn });

runReadPortContract("http adapter (recorded samples)", () => make(), {
  taskId: "t-1", workflowId: "w-1", executionId: "e-1", missingTaskId: "t-404",
});

describe("FR-DB-INT-001 / FR-DB-INT-002 / FR-DB-INT-004 runtime HTTP adapter", () => {
  it("FR-DB-INT-004.1 reports G-01, G-02, G-03, G-06 capabilities as false", () => {
    const c = make().capabilities;
    expect(c).toMatchObject({ listTasks: false, listWorkflows: false, queryEvents: false, creativeGraph: false, artifactRead: false, planData: false });
  });
  it("FR-DB-INT-001.1/.2/.3 issues only GET, only to the configured host, only the listed endpoints", async () => {
    const calls: Call[] = [];
    const p = make(calls);
    await p.health(); await p.listAgents(); await p.listSkills(); await p.listTools();
    await p.getTask("t-1"); await p.getTaskExecutions("t-1"); await p.getWorkflow("w-1"); await p.getExecution("e-1");
    expect(calls.map((c) => c.method)).toEqual(Array(8).fill("GET"));
    expect(calls.every((c) => new URL(c.url).host === "localhost:8000")).toBe(true);
    expect(calls.map((c) => c.url.replace(BASE, ""))).toEqual([
      "/health", "/agents", "/skills", "/tools", "/tasks/t-1", "/tasks/t-1/executions", "/workflows/w-1", "/executions/e-1",
    ]);
  });
  it("FR-DB-INT-001.3 encodes ids so an id cannot redirect the request to another host", async () => {
    const calls: Call[] = [];
    await make(calls).getTask("//evil.example/x").catch(() => undefined);
    expect(new URL(calls[0].url).host).toBe("localhost:8000");
  });
  it("maps the error envelope to code, message and correlation id (FR-DB-NAV-003.2)", async () => {
    const err = (await make().getTask("t-404").catch((e) => e)) as AdapterError;
    expect(err.kind).toBe("api");
    expect(err.details.status).toBe(404);
    expect(err.details.api).toEqual({ code: "NOT_FOUND", message: "Task does not exist.", correlation_id: "c-123" });
  });
  it("a body that is not an error envelope still gives a typed api error", async () => {
    const f = (async () => new Response("<html>boom</html>", { status: 500 })) as typeof fetch;
    const err = (await make([], {}, f).health().catch((e) => e)) as AdapterError;
    expect(err.kind).toBe("api");
    expect(err.details.api?.code).toBe("UNKNOWN");
    expect(err.message).not.toContain("boom");
  });
  it("unreachable Core is a network error, never a mock fallback", async () => {
    const f = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
    const err = (await make([], {}, f).health().catch((e) => e)) as AdapterError;
    expect(err.kind).toBe("network");
    expect(err.message).toBe("Core not reachable");
  });
  it("FR-DB-INT-002.1 a shape violation names the endpoint and field", async () => {
    const err = (await make([], { "/tasks/t-1": { task_id: "t-1", status: "x", created_at: "z" } }).getTask("t-1").catch((e) => e)) as AdapterError;
    expect(err.kind).toBe("shape");
    expect(err.details.endpoint).toBe("/tasks/t-1");
    expect(err.details.issues?.join()).toContain("objective");
  });
  it("FR-DB-INT-002.2 unknown extra fields are ignored; missing optional fields stay undefined", async () => {
    const t = await make([], { "/tasks/t-1": { task_id: "t-1", objective: "o", status: "s", created_at: "2026-01-01T00:00:00Z", brand_new: 1 } }).getTask("t-1");
    expect(t.updated_at).toBeUndefined();
    expect(t.active_workflow_ref).toBeUndefined();
  });
  it("accepts list responses wrapped as { items: [...] }", async () => {
    const wrapped = make([], { "/agents": { items: [{ id: "a", name: "A", status: "active" }] } });
    expect(await wrapped.listAgents()).toHaveLength(1);
  });
  it("stamps provenance runtime even if the payload claims mock", async () => {
    const p = make([], { "/health": { status: "ok", service: "s", version: "1", provenance: "mock" } });
    expect((await p.health()).provenance).toBe("runtime");
  });
});