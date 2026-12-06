import { describe, expect, it } from "vitest";
import { parseAgent, parseExecution, parseHealth, parseSkill, parseTask, parseTool, parseWorkflow } from "@/model/runtime";
import { parseGraphDocument } from "@/model/graph";
import { ValidationError } from "@/model/validate";

const valid = {
  health: { status: "ok", service: "s", version: "0.1.0" },
  agent: { id: "a", name: "A", status: "active" },
  skill: { id: "s", name: "S", version: "1", status: "active" },
  tool: { id: "t", name: "T", status: "active" },
  task: { task_id: "t1", objective: "o", status: "pending", created_at: "2026-01-01T00:00:00Z" },
  workflow: {
    workflow_id: "w", task_id: "t", plan_version: 1, status: "approved",
    steps: [{ step_id: "s1", name: "n", sequence: 1, depends_on: [], agent_id: "a", status: "pending" }],
  },
  execution: { execution_id: "e", task_id: "t", agent_id: "a", status: "completed" },
};
const parsers = {
  health: parseHealth, agent: parseAgent, skill: parseSkill, tool: parseTool,
  task: parseTask, workflow: parseWorkflow, execution: parseExecution,
} as const;
// field to drop, field to corrupt
const bad: Record<keyof typeof parsers, [string, string, unknown]> = {
  health: ["status", "version", 5],
  agent: ["id", "name", 5],
  skill: ["version", "id", 5],
  tool: ["name", "status", 5],
  task: ["objective", "task_id", 5],
  workflow: ["workflow_id", "plan_version", "x"],
  execution: ["execution_id", "status", 5],
};

describe("FR-DB-INT-002 / NFR-DB-007 runtime DTO validators", () => {
  for (const key of Object.keys(parsers) as (keyof typeof parsers)[]) {
    const parse = parsers[key];
    it(`${key}: accepts a valid sample and ignores unknown extra fields`, () => {
      expect(() => parse({ ...valid[key], surprise: { a: 1 } })).not.toThrow();
    });
    it(`${key}: rejects a missing required field, naming it`, () => {
      const [drop] = bad[key];
      const copy: Record<string, unknown> = { ...valid[key] };
      delete copy[drop];
      expect(() => parse(copy)).toThrowError(new RegExp(drop));
    });
    it(`${key}: rejects a wrong type, naming the field`, () => {
      const [, field, value] = bad[key];
      try {
        parse({ ...valid[key], [field]: value });
        throw new Error("did not throw");
      } catch (e) {
        expect(e).toBeInstanceOf(ValidationError);
        expect((e as ValidationError).issues.join()).toContain(field);
      }
    });
  }
  it("nested step errors carry an indexed path", () => {
    const w = structuredClone(valid.workflow) as { steps: Record<string, unknown>[] };
    delete w.steps[0].name;
    expect(() => parseWorkflow(w)).toThrowError(/steps\[0\]\.name/);
  });
});

describe("FR-DB-EXG-001 / FR-DB-CRG-001 GraphDocument validator", () => {
  const doc = {
    id: "g", kind: "anything", title: "T", provenance: "mock", constraints: { acyclic: true },
    nodes: [{ id: "n1", label: "N", node_type: "free-type" }],
    edges: [{ id: "e1", from: "n1", to: "n1", relation: "free-relation" }],
  };
  it("accepts free-string kind, node_type and relation", () => {
    expect(parseGraphDocument(doc).nodes[0].node_type).toBe("free-type");
  });
  it("rejects a missing field and a wrong type with field names", () => {
    expect(() => parseGraphDocument({ ...doc, constraints: {} })).toThrowError(/constraints\.acyclic/);
    expect(() => parseGraphDocument({ ...doc, nodes: [{ id: 1 }] })).toThrowError(/nodes\[0\]\.id/);
  });
});
