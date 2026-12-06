"use client";
import { computeProgress, validatePlan } from "@/logic/plan";
import { Async } from "@/ui/Async";
import { MockNotice } from "@/ui/MockNotice";
import { Checklist, DataProblems, MilestoneList, NoPlanData, ProgressTree } from "./components";
import { usePlan } from "./usePlan";

/** Plan and progress: tree, checklist, milestones, data problems (FR-DB-PLN-*, PRG-*). */
export function PlanView() {
  const { available, state } = usePlan();
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Plan and progress <MockNotice records={[state.data?.plan, ...(state.data?.records ?? [])]} /></h1>
      {!available ? <NoPlanData available={false} /> : (
        <Async state={state} what="plan">
          {({ plan, records, evidence }) => {
            if (!plan) return <NoPlanData available />;
            const progress = computeProgress(plan, records);
            return (
              <>
                <p className="mb-2 text-sm">{plan.title}. Estimates carry their basis. Estimated and verified progress are never combined.</p>
                <DataProblems problems={validatePlan(plan, records)} />
                <h2 className="mt-3 font-semibold">Progress</h2>
                <ProgressTree doc={plan} progress={progress} />
                <h2 className="mt-4 font-semibold">Milestones</h2>
                <MilestoneList doc={plan} records={records} />
                <h2 className="mt-4 font-semibold">Checklist</h2>
                <Checklist doc={plan} records={records} evidence={evidence} />
              </>
            );
          }}
        </Async>
      )}
    </section>
  );
}