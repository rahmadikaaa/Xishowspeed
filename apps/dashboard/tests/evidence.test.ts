import { describe, expect, it } from "vitest";
import { createHttpAdapter } from "@/data/http-adapter";
import { EVIDENCE_LABEL, resolveEvidence } from "@/features/planning/evidence";
import { BASE, fakeFetch, type Call } from "./helpers/fake-core";
import { stubSource } from "./helpers/stub-source";

const exec = (status: string) => ({
  execution_id: "e-2", task_id: "t-1", agent_id: "mock-research-agent", status, attempt: 1, loaded_skills: [],
});
const runtime = (calls: Call[] = [], extra: Record<string, unknown> = {}) =>
  createHttpAdapter({ baseUrl: BASE, fetchFn: fakeFetch(calls, extra) });
const ref = (id: string) => ({ entity_type: "execution", entity_id: id }) as const;

describe("FR-DB-PRG-003.1 evidence resolution", () => {
  it("FR-DB-PRG-003.1 runtime: completed execution via GET /executions/{id} is confirmed", async () => {
    const calls: Call[] = [];
    const r = await resolveEvidence(runtime(calls), ref("e-1"));
    expect(r.status).toBe("confirmed");
    expect(EVIDENCE_LABEL[r.status]).toBe("evidence confirmed");
    expect(calls.map((c) => c.url.replace(BASE, ""))).toEqual(["/executions/e-1"]);
    expect(calls[0].method ?? "GET").toBe("GET");
  });

  it.each(["failed", "running", "pending"])("FR-DB-PRG-003.1 runtime: status %s is not confirmed", async (status) => {
    const r = await resolveEvidence(runtime([], { "/executions/e-2": exec(status) }), ref("e-2"));
    expect(r.status).toBe("not_confirmed");
    expect(EVIDENCE_LABEL[r.status]).toBe("evidence not confirmed");
  });

  it("FR-DB-PRG-003.1 runtime: 404 is not confirmed", async () => {
    const r = await resolveEvidence(runtime(), ref("e-missing"));
    expect(r.status).toBe("not_confirmed");
    expect(r.execution).toBeUndefined();
  });

  it("FR-DB-PRG-003.1 mock source: labelled mock evidence, never confirmed", async () => {
    const r = await resolveEvidence(stubSource(), ref("e1"));
    expect(r.status).toBe("mock");
    expect(EVIDENCE_LABEL[r.status]).toBe("mock evidence");
  });

  it("FR-DB-PRG-003.1 mock source: 404 is still mock evidence", async () => {
    expect((await resolveEvidence(stubSource(), ref("nope"))).status).toBe("mock");
  });
});
