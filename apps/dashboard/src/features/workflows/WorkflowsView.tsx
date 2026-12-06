"use client";
import Link from "next/link";
import { ActionSlot } from "@/actions/ActionContext";
import { Async } from "@/ui/Async";
import { useDashboard } from "@/ui/DashboardContext";
import { Field } from "@/ui/Field";
import { IdLookup } from "@/ui/IdLookup";
import { MockNotice } from "@/ui/MockNotice";
import { StateView } from "@/ui/StateView";
import { StatusBadge } from "@/ui/StatusBadge";
import { PlanVersions } from "@/ui/PlanVersions";
import { useAsync } from "@/ui/useAsync";

export function WorkflowsView({ workflowId }: { workflowId?: string }) {
  const { source } = useDashboard();
  if (!workflowId) return <WorkflowList />;
  return <WorkflowDetail workflowId={workflowId} key={source.id + workflowId} />;
}

function WorkflowList() {
  const { source } = useDashboard();
  const list = useAsync(async () => (source.listWorkflows ? source.listWorkflows() : []), [source.id]);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Workflows <MockNotice records={list.data ?? []} /></h1>
      {source.capabilities.listWorkflows ? (
        <Async state={list} what="workflows" isEmpty={(d) => d.length === 0}>
          {(w) => (
            <table className="w-full text-left text-sm">
              <thead><tr><th>Id</th><th>Task</th><th>Plan version</th><th>Status</th></tr></thead>
              <tbody>
                {w.map((x) => (
                  <tr key={x.workflow_id}>
                    <td><Link className="underline" href={`/workflows/${encodeURIComponent(x.workflow_id)}`}>{x.workflow_id}</Link></td>
                    <td>{x.task_id}</td><td>{x.plan_version}</td><td><StatusBadge status={x.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Async>
      ) : (
        <StateView kind="unavailable" what="Workflow listing" gap="G-02" note="Open a workflow by id, or from a task's active workflow." />
      )}
      <IdLookup label="Workflow id" basePath="/workflows" />
    </section>
  );
}

function WorkflowDetail({ workflowId }: { workflowId: string }) {
  const { source } = useDashboard();
  const wf = useAsync(() => source.getWorkflow(workflowId), [source.id, workflowId]);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Workflow <MockNotice records={[wf.data]} /></h1>
      <Async state={wf} what="workflow">
        {(w) => (
          <>
            <dl data-testid="workflow-detail">
              <Field label="Id">{w.workflow_id}</Field>
              <Field label="Task"><Link className="underline" href={`/tasks/${encodeURIComponent(w.task_id)}`}>{w.task_id}</Link></Field>
              <Field label="Plan version">{String(w.plan_version)}</Field>
              <Field label="Status"><StatusBadge status={w.status} /></Field>
              {(w.approved_at || w.approved_by) && <Field label="Approved">{`${w.approved_at ?? "unavailable"} by ${w.approved_by ?? "unavailable"}`}</Field>}
              {(w.rejected_at || w.rejected_by) && <Field label="Rejected">{`${w.rejected_at ?? "unavailable"} by ${w.rejected_by ?? "unavailable"}`}</Field>}
            </dl>
            <div className="my-2 flex gap-2">
              <ActionSlot action="approvePlan" label="Approve plan" params={{ workflowId }} />
              <ActionSlot action="rejectPlan" label="Reject plan" params={{ workflowId }} />
              <ActionSlot action="executeWorkflow" label="Execute workflow" params={{ workflowId }} />
            </div>
            <h2 className="mt-3 font-semibold">Plan versions</h2>
            <PlanVersions workflow={w} />
            <p className="mt-3"><Link className="underline" href={`/workflows/${encodeURIComponent(w.workflow_id)}/graph`}>Open execution dependency graph</Link></p>
            <h2 className="mt-3 font-semibold">Steps</h2>
            <table className="w-full text-left text-sm">
              <thead><tr><th>#</th><th>Id</th><th>Name</th><th>Status</th><th>Agent</th><th>Skills</th><th>Depends on</th></tr></thead>
              <tbody>
                {[...w.steps].sort((a, b) => a.sequence - b.sequence || a.step_id.localeCompare(b.step_id)).map((s) => (
                  <tr key={s.step_id}>
                    <td>{s.sequence}</td><td>{s.step_id}</td><td>{s.name}</td><td><StatusBadge status={s.status} /></td>
                    <td>{s.agent_id}</td><td>{s.skill_ids.join(", ") || "none"}</td><td>{s.depends_on.join(", ") || "none"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Async>
    </section>
  );
}