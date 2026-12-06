import { AdapterError } from "@/data/errors";
import type { ReadPort } from "@/data/ports";
import type { Ref } from "@/model/common";
import type { ProgressRecord } from "@/model/plan";
import type { Execution } from "@/model/runtime";

export type EvidenceStatus = "confirmed" | "not_confirmed" | "mock" | "unsupported" | "check_failed";
export interface EvidenceResult { ref: Ref; status: EvidenceStatus; execution?: Execution }

export const EVIDENCE_LABEL: Record<EvidenceStatus, string> = {
  confirmed: "evidence confirmed",
  not_confirmed: "evidence not confirmed",
  mock: "mock evidence",
  unsupported: "evidence not confirmed (this reference type cannot be checked in M1)",
  check_failed: "evidence not confirmed (the check failed)",
};

/**
 * Resolves one evidence reference (FR-DB-PRG-003.1). Runtime: an `execution` ref is read through
 * GET /executions/{id}; any status other than `completed`, or a 404, is "not confirmed". Mock: "mock evidence".
 */
export async function resolveEvidence(source: ReadPort, ref: Ref): Promise<EvidenceResult> {
  const mock = source.id === "mock";
  if (ref.entity_type !== "execution") return { ref, status: mock ? "mock" : "unsupported" };
  try {
    const execution = await source.getExecution(ref.entity_id);
    return { ref, execution, status: mock ? "mock" : execution.status === "completed" ? "confirmed" : "not_confirmed" };
  } catch (e) {
    if (e instanceof AdapterError && e.isNotFound) return { ref, status: mock ? "mock" : "not_confirmed" };
    return { ref, status: "check_failed" };
  }
}

export async function resolveAll(source: ReadPort, records: ProgressRecord[]): Promise<Map<string, EvidenceResult[]>> {
  const out = new Map<string, EvidenceResult[]>();
  await Promise.all(
    records.filter((r) => r.evidence_refs.length > 0).map(async (r) => {
      out.set(r.item_id, await Promise.all(r.evidence_refs.map((ref) => resolveEvidence(source, ref))));
    }),
  );
  return out;
}