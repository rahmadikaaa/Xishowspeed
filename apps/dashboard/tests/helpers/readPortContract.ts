import { describe, expect, it } from "vitest";
import { AdapterError } from "@/data/errors";
import type { ReadPort } from "@/data/ports";

export interface ContractIds {
  taskId: string;
  workflowId: string;
  executionId: string;
  missingTaskId: string;
}

const MUTATING = /^(create|post|put|patch|delete|update|approve|reject|execute|cancel|set|write|save)/i;

/** One contract suite for every ReadPort adapter (FR-DB-MOK-002.1). Data-agnostic: ids come from the caller. */
export function runReadPortContract(name: string, make: () => ReadPort, ids: ContractIds) {
  describe(`FR-DB-MOK-002.1 ReadPort contract: ${name}`, () => {
    it("reports a source id and capability flags", () => {
      const p = make();
      expect(["runtime", "mock"]).toContain(p.id);
      for (const k of ["listTasks", "listWorkflows", "queryEvents", "planData", "creativeGraph", "artifactRead"] as const)
        expect(typeof p.capabilities[k]).toBe("boolean");
    });
    it("FR-DB-INT-004.1 optional methods exist exactly when their flag is true", () => {
      const p = make();
      expect(!!p.listTasks).toBe(p.capabilities.listTasks);
      expect(!!p.listWorkflows).toBe(p.capabilities.listWorkflows);
      expect(!!p.getPlanDocument).toBe(p.capabilities.planData);
      expect(!!p.getProgressRecords).toBe(p.capabilities.planData);
      expect(!!p.listCreativeGraphs).toBe(p.capabilities.creativeGraph);
      expect(!!p.getArtifact).toBe(p.capabilities.artifactRead);
    });
    it("FR-DB-ACT-001 / FR-DB-INT-001 has no mutating method", () => {
      const p = make();
      const names = new Set<string>();
      for (let o: object | null = p; o && o !== Object.prototype; o = Object.getPrototypeOf(o))
        Object.getOwnPropertyNames(o).forEach((n) => names.add(n));
      expect([...names].filter((n) => MUTATING.test(n))).toEqual([]);
    });
    it("health returns status, service, version", async () => {
      const h = await make().health();
      expect(h.status).toBeTruthy();
      expect(h.service).toBeTruthy();
      expect(h.version).toBeTruthy();
    });
    it("registries return validated records stamped with the source provenance", async () => {
      const p = make();
      for (const list of [await p.listAgents(), await p.listSkills(), await p.listTools()]) {
        expect(Array.isArray(list)).toBe(true);
        for (const r of list) {
          expect(r.id).toBeTruthy();
          expect(r.provenance).toBe(p.id);
        }
      }
    });
    it("task, executions, workflow and execution resolve by id", async () => {
      const p = make();
      expect((await p.getTask(ids.taskId)).task_id).toBe(ids.taskId);
      const execs = await p.getTaskExecutions(ids.taskId);
      expect(Array.isArray(execs)).toBe(true);
      const wf = await p.getWorkflow(ids.workflowId);
      expect(wf.workflow_id).toBe(ids.workflowId);
      expect(Array.isArray(wf.steps)).toBe(true);
      expect((await p.getExecution(ids.executionId)).execution_id).toBe(ids.executionId);
    });
    it("a missing task is a typed 404 error, not a crash", async () => {
      const err = await make().getTask(ids.missingTaskId).catch((e) => e);
      expect(err).toBeInstanceOf(AdapterError);
      expect((err as AdapterError).isNotFound).toBe(true);
    });
  });
}
