"use client";
import { useMemo, useState } from "react";
import { validatePlan } from "@/logic/plan";
import { actualsFromExecutions, buildSchedule } from "@/logic/schedule";
import type { Execution } from "@/model/runtime";
import { Async } from "@/ui/Async";
import { MockNotice } from "@/ui/MockNotice";
import { DataProblems, NoPlanData } from "./components";
import { GanttChart, ScheduleTable, ScheduleWarnings } from "./GanttChart";
import { usePlan } from "./usePlan";

/** Gantt-style timeline with planned and actual bars, warnings and a table alternative (FR-DB-TLN-*). */
export function TimelineView() {
  const { available, state } = usePlan();
  const [sel, setSel] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const built = useMemo(() => {
    const d = state.data;
    if (!d?.plan) return null;
    // Actuals from linked Core executions. Planned values never feed this map (FR-DB-PLN-002.4).
    const ev = new Map<string, Execution[]>();
    for (const [id, results] of d.evidence) {
      const execs = results.map((r) => r.execution).filter((e): e is Execution => !!e);
      if (execs.length) ev.set(id, execs);
    }
    return buildSchedule(d.plan, { records: d.records, executionActuals: actualsFromExecutions(ev), now: new Date() });
  }, [state.data]);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Timeline <MockNotice records={[state.data?.plan]} /></h1>
      {!available ? <NoPlanData available={false} /> : (
        <Async state={state} what="plan">
          {({ plan, records }) => {
            if (!plan || !built) return <NoPlanData available />;
            return (
              <>
                <p className="mb-2 text-sm">
                  {plan.title}. Anchor: {plan.anchor.kind === "relative" ? "relative (Day n)" : `calendar from ${plan.anchor.start_date}`}. Planned values are estimates with a stated basis. Actuals come only from linked executions or evidenced records.
                </p>
                <DataProblems problems={validatePlan(plan, records)} />
                <h2 className="font-semibold">Schedule warnings</h2>
                <ScheduleWarnings warnings={built.warnings} />
                <div className="my-2">
                  <button type="button" aria-pressed={table} className="rounded border px-2 py-0.5 text-sm" onClick={() => setTable((t) => !t)}>{table ? "Show chart" : "Show as table"}</button>
                </div>
                {table ? <ScheduleTable schedule={built} /> : <GanttChart schedule={built} selectedId={sel} onSelect={setSel} deps={plan.dependencies} />}
                <h2 className="mt-4 font-semibold">Unscheduled</h2>
                {built.unscheduled.length === 0 ? <p className="text-sm">All items are scheduled.</p> : (
                  <ul data-testid="unscheduled" className="list-disc pl-6 text-sm">{built.unscheduled.map((i) => <li key={i.id}>{i.title} <span className="text-gray-500">({i.id}, {i.kind})</span></li>)}</ul>
                )}
              </>
            );
          }}
        </Async>
      )}
    </section>
  );
}