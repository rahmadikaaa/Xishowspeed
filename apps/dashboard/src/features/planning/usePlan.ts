"use client";
import type { PlanDocument, ProgressRecord } from "@/model/plan";
import { useDashboard } from "@/ui/DashboardContext";
import { useAsync, type AsyncState } from "@/ui/useAsync";
import { resolveAll, type EvidenceResult } from "./evidence";

export interface PlanData {
  plan: PlanDocument | null;
  records: ProgressRecord[];
  evidence: Map<string, EvidenceResult[]>;
}

/** Plan, progress records and resolved evidence from the active source. `available` is the planData capability. */
export function usePlan(): { available: boolean; state: AsyncState<PlanData> } {
  const { source } = useDashboard();
  const available = !!source.capabilities.planData && !!source.getPlanDocument;
  const state = useAsync<PlanData>(async () => {
    if (!source.getPlanDocument || !source.getProgressRecords) return { plan: null, records: [], evidence: new Map() };
    const plan = await source.getPlanDocument();
    if (!plan) return { plan: null, records: [], evidence: new Map() };
    const records = await source.getProgressRecords();
    return { plan, records, evidence: await resolveAll(source, records) };
  }, [source.id]);
  return { available, state };
}