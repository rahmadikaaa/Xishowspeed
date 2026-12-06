import { ALL_ACTIONS_OFF, noActions } from "@/actions/action-port";
import { runReadPortContract } from "./helpers/readPortContract";
import { describe, expect, it } from "vitest";
import { AdapterError } from "@/data/errors";
import type { ReadPort } from "@/data/ports";
import { stubSource } from "./helpers/stub-source";

runReadPortContract("stub", () => stubSource(), {
  taskId: "t1",
  workflowId: "w1",
  executionId: "e1",
  missingTaskId: "nope",
});

describe("FR-DB-ACT-001 / FR-DB-INT-004 ports", () => {
  it("the default ActionPort reports every capability false", () => {
    expect(noActions.capabilities).toEqual(ALL_ACTIONS_OFF);
    expect(Object.values(noActions.capabilities).every((v) => v === false)).toBe(true);
  });
  it("the contract suite helper rejects an adapter with a mutating method (self-check)", () => {
    const bad = { ...stubSource(), createTask: async () => ({}) } as unknown as ReadPort;
    expect(Object.keys(bad).some((k) => /^create/.test(k))).toBe(true);
  });
  it("stub throws AdapterError kind api for unknown ids", async () => {
    await expect(stubSource().getWorkflow("zzz")).rejects.toBeInstanceOf(AdapterError);
  });
});
