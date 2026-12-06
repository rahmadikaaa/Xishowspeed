"use client";
import Link from "next/link";
import { GraphPanel } from "@/graph-core/GraphPanel";
import type { GraphNode } from "@/model/graph";
import type { Execution, Workflow } from "@/model/runtime";
import { neighbours } from "@/graph-core/graph";
import { Async } from "@/ui/Async";
import { useDashboard } from "@/ui/DashboardContext";
import { ExecutionTable } from "@/ui/ExecutionTable";
import { Field } from "@/ui/Field";
import { MockNotice } from "@/ui/MockNotice";
import { PlanVersions } from "@/ui/PlanVersions";
import { StateView } from "@/ui/StateView";
import { StatusBadge } from "@/ui/StatusBadge";
import { useAsync } from "@/ui/useAsync";
import { buildExecutionGraph, classifyAll, type StepClass } from "./build";

/** View 1: Execution Dependency Graph (FR-DB-EXG-*). Built only from a Workflow DTO. */
export function ExecutionGraphView({ workflowId }: { workflowId: string }) {
  const { source } = useDashboard();
  const wf = useAsync(() => source.getWorkflow(workflowId), [source.id, workflowId]);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Execution dependency graph <MockNotice records={[wf.data]} /></h1>
      <Async state={wf} what="workflow">
        {(w) => {
          const doc = buildExecutionGraph(w);
          const cls = classifyAll(w);
          return (
            <>
              <p className="mb-2 text-sm">
                Workflow {w.workflow_id}, plan version {w.plan_version}, <StatusBadge status={w.status} />.{" "}
                <Link className="underline" href={`/workflows/${encodeURIComponent(w.workflow_id)}`}>Workflow detail</Link>
              </p>
              <div className="mb-3"><PlanVersions workflow={w} suffix="/graph" /></div>
              <GraphPanel
                doc={doc}
                badge={(n) => { const c = cls.get(n.id); return c && c.state !== "normal" ? c.state : undefined; }}
                inspector={(n, select) => <StepInspector node={n} workflow={w} cls={cls.get(n.id)!} doc={doc} select={select} />}
              />
            </>
          );
        }}
      </Async>
    </section>
  );
}

function StepInspector({ node, workflow, cls, doc, select }: {
  node: GraphNode; workflow: Workflow; cls: StepClass; doc: ReturnType<typeof buildExecutionGraph>; select: (id: string | null) => void;
}) {
  const step = workflow.steps.find((s) => s.step_id === node.id)!;
  const { incoming, outgoing } = neighbours(doc, node.id);
  const list = (items: typeof incoming, empty: string) => items.length === 0 ? <span>{empty}</span> : (
    <ul>{items.map((x) => {
      const id = x.node?.id ?? "";
      return <li key={x.edge.id}><button type="button" className="underline" onClick={() => select(id)}>{x.node?.label ?? id}</button> <span className="text-xs">({id}{x.node?.status ? `, ${x.node.status}` : ""})</span></li>;
    })}</ul>
  );
  return (
    <div data-testid="step-inspector">
      <h2 className="font-semibold">{step.name}</h2>
      <dl>
        <Field label="Step id">{step.step_id}</Field>
        <Field label="Objective">{step.objective}</Field>
        <Field label="Status"><StatusBadge status={step.status} /></Field>
        <Field label="Display state">
          {cls.state === "normal" ? "normal" : <StatusBadge status={cls.state} display />}
        </Field>
        {cls.state !== "normal" && (
          <Field label="Reason">
            <span data-testid="state-reason">
              {cls.state === "blocked" ? "Blocked by" : "Waiting for"}{" "}
              {cls.reasons.map((r) => `${r.id} (${r.status})`).join(", ")}
            </span>
          </Field>
        )}
        <Field label="Sequence">{String(step.sequence)}</Field>
        <Field label="Agent">{step.agent_id}</Field>
        <Field label="Skills">{step.skill_ids.join(", ") || "none"}</Field>
        <Field label="Upstream">{list(incoming, "none")}</Field>
        <Field label="Downstream">{list(outgoing, "none")}</Field>
      </dl>
      <h3 className="mt-2 font-semibold">Executions</h3>
      <StepExecutions workflow={workflow} stepId={step.step_id} />
    </div>
  );
}

function StepExecutions({ workflow, stepId }: { workflow: Workflow; stepId: string }) {
  const { source } = useDashboard();
  const execs = useAsync<Execution[]>(async () => {
    const all = await source.getTaskExecutions(workflow.task_id);
    const mine = all.filter((e) => e.workflow_step_id === stepId);
    // The list may omit loaded skills and error text, so read each execution's own detail when possible.
    return Promise.all(mine.map((e) => source.getExecution(e.execution_id).catch(() => e)));
  }, [source.id, workflow.task_id, stepId]);
  if (execs.status === "error") return <StateView kind="unavailable" what="Executions" gap="G-04" note="They could not be loaded for this step." />;
  return <Async state={execs} what="executions">{(e) => <ExecutionTable executions={e} detailed />}</Async>;
}