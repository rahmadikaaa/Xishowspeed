"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { computeProgress, milestoneStatuses } from "@/logic/plan";
import { toAxis, formatAxis } from "@/logic/schedule";
import { ProgressPair, NoPlanData } from "@/features/planning/components";
import { usePlan } from "@/features/planning/usePlan";
import { AdapterError } from "@/data/errors";
import { Async } from "@/ui/Async";
import { useDashboard } from "@/ui/DashboardContext";
import { MockNotice } from "@/ui/MockNotice";
import { StateView } from "@/ui/StateView";
import { StatusBadge } from "@/ui/StatusBadge";
import { useAsync } from "@/ui/useAsync";

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded border p-3"><h2 className="mb-1 font-semibold">{title}</h2>{children}</div>;
}

export function OverviewView() {
  const { source } = useDashboard();
  const health = useAsync(() => source.health(), [source.id]);
  const agents = useAsync(() => source.listAgents(), [source.id]);
  const skills = useAsync(() => source.listSkills(), [source.id]);
  const tools = useAsync(() => source.listTools(), [source.id]);
  const tasks = useAsync(async () => (source.listTasks ? source.listTasks() : []), [source.id]);
  const wfs = useAsync(async () => (source.listWorkflows ? source.listWorkflows() : []), [source.id]);
  const unreachable = health.status === "error" && health.error instanceof AdapterError && health.error.kind === "network";
  const count = (s: { status: string; data?: unknown[]; error?: unknown }) =>
    s.status === "error" ? <StateView kind="error" error={s.error} /> : s.data ? <span className="text-2xl">{s.data.length}</span> : <StateView kind="loading" />;
  const byStatus = (list: { status: string }[]) => {
    const m = new Map<string, number>();
    list.forEach((x) => m.set(x.status, (m.get(x.status) ?? 0) + 1));
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  };
  return (
    <section>
      <h1 className="mb-3 text-xl font-semibold">Overview <MockNotice records={[health.data, ...(agents.data ?? []), ...(skills.data ?? []), ...(tools.data ?? [])]} /></h1>
      {unreachable && <p role="alert" className="mb-3 rounded border border-red-400 bg-red-50 p-3" data-testid="core-unreachable">Core not reachable. No mock data is substituted.</p>}
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Core health">
          {health.status === "error" && !unreachable ? <StateView kind="error" error={health.error} /> : unreachable ? <span>Core not reachable</span> : (
            <Async state={health} what="health">{(h) => <p>{h.service} {h.version} <StatusBadge status={h.status} /></p>}</Async>
          )}
        </Card>
        <Card title="Agents"><Link href="/agents" className="underline">{count(agents)}</Link></Card>
        <Card title="Skills"><Link href="/skills" className="underline">{count(skills)}</Link></Card>
        <Card title="Tools"><Link href="/tools" className="underline">{count(tools)}</Link></Card>
        <Card title="Tasks by status">
          {source.capabilities.listTasks ? <Async state={tasks} what="tasks">{(t) => <StatusCounts rows={byStatus(t)} />}</Async> : <StateView kind="unavailable" what="Task counts" gap="G-01" />}
        </Card>
        <Card title="Workflows by status">
          {source.capabilities.listWorkflows ? <Async state={wfs} what="workflows">{(w) => <StatusCounts rows={byStatus(w)} />}</Async> : <StateView kind="unavailable" what="Workflow counts" gap="G-02" />}
        </Card>
      </div>
      <PlanningSummary />
    </section>
  );
}

function StatusCounts({ rows }: { rows: [string, number][] }) {
  if (rows.length === 0) return <p className="text-sm">None.</p>;
  return <ul>{rows.map(([s, n]) => <li key={s}><StatusBadge status={s} /> {n}</li>)}</ul>;
}

/** Estimated and verified side by side, plus the next milestone (FR-DB-TSK-003.3). */
export function PlanningSummary() {
  const { available, state } = usePlan();
  return (
    <div className="mt-4 rounded border p-3" data-testid="planning-summary">
      <h2 className="mb-1 font-semibold">Planning summary</h2>
      {!available ? <NoPlanData available={false} /> : (
        <Async state={state} what="plan">
          {({ plan, records }) => {
            if (!plan) return <NoPlanData available />;
            const prog = computeProgress(plan, records);
            const roots = plan.items.filter((i) => i.kind === "operation").sort((a, b) => a.id.localeCompare(b.id));
            const next = milestoneStatuses(plan, records)
              .filter((m) => !m.reached && m.target !== undefined)
              .sort((a, b) => toAxis(a.target!, plan.anchor) - toAxis(b.target!, plan.anchor) || a.itemId.localeCompare(b.itemId))[0];
            const title = (id: string) => plan.items.find((i) => i.id === id)?.title ?? id;
            return (
              <>
                <MockNotice records={[plan]} />
                {roots.map((r) => <p key={r.id} className="my-1"><strong>{r.title}</strong>: <ProgressPair p={prog.find((p) => p.itemId === r.id)!} /></p>)}
                <p className="mt-1 text-sm" data-testid="next-milestone">
                  Next milestone: {next ? `${title(next.itemId)}, target ${formatAxis(toAxis(next.target!, plan.anchor), plan.anchor)}` : "none with a target"}
                </p>
                <p className="mt-1 text-sm"><Link className="underline" href="/plan">Plan and progress</Link> · <Link className="underline" href="/timeline">Timeline</Link></p>
              </>
            );
          }}
        </Async>
      )}
    </div>
  );
}