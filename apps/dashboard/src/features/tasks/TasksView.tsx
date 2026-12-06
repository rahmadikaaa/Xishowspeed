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
import { useAsync } from "@/ui/useAsync";
import { ExecutionTable } from "@/ui/ExecutionTable";

export function TasksView({ taskId }: { taskId?: string }) {
  const { source } = useDashboard();
  if (!taskId) return <TaskList />;
  return <TaskDetail taskId={taskId} key={source.id + taskId} />;
}

function TaskList() {
  const { source } = useDashboard();
  const list = useAsync(async () => (source.listTasks ? source.listTasks() : []), [source.id]);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Tasks <MockNotice records={list.data ?? []} /></h1>
      {source.capabilities.listTasks ? (
        <Async state={list} what="tasks" isEmpty={(d) => d.length === 0}>
          {(tasks) => (
            <table className="w-full text-left text-sm">
              <thead><tr><th>Id</th><th>Objective</th><th>Status</th><th>Created</th></tr></thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.task_id}>
                    <td><Link className="underline" href={`/tasks/${encodeURIComponent(t.task_id)}`}>{t.task_id}</Link></td>
                    <td>{t.objective}</td>
                    <td><StatusBadge status={t.status} /></td>
                    <td>{t.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Async>
      ) : (
        <StateView kind="unavailable" what="Task listing" gap="G-01" note="Open a task by id." />
      )}
      <IdLookup label="Task id" basePath="/tasks" />
    </section>
  );
}

function TaskDetail({ taskId }: { taskId: string }) {
  const { source } = useDashboard();
  const task = useAsync(() => source.getTask(taskId), [source.id, taskId]);
  const execs = useAsync(() => source.getTaskExecutions(taskId), [source.id, taskId]);
  return (
    <section>
      <h1 className="mb-2 text-xl font-semibold">Task <MockNotice records={[task.data, ...(execs.data ?? [])]} /></h1>
      <Async state={task} what="task">
        {(t) => (
          <dl data-testid="task-detail">
            <Field label="Id">{t.task_id}</Field>
            <Field label="Objective">{t.objective}</Field>
            <Field label="Status"><StatusBadge status={t.status} /></Field>
            <Field label="Created">{t.created_at}</Field>
            <Field label="Active workflow">
              {t.active_workflow_ref ? <Link className="underline" href={`/workflows/${encodeURIComponent(t.active_workflow_ref)}`}>{t.active_workflow_ref}</Link> : "none"}
            </Field>
          </dl>
        )}
      </Async>
      <div className="mt-2"><ActionSlot action="createPlan" label="Create plan" params={{ taskId }} /></div>
      <h2 className="mt-4 font-semibold">Executions</h2>
      <Async state={execs} what="executions">{(e) => <ExecutionTable executions={e} />}</Async>
    </section>
  );
}