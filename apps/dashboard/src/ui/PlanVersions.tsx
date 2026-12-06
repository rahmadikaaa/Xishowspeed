"use client";
import Link from "next/link";
import type { Workflow } from "@/model/runtime";
import { Async } from "./Async";
import { useDashboard } from "./DashboardContext";
import { StateView } from "./StateView";
import { StatusBadge } from "./StatusBadge";
import { useAsync } from "./useAsync";

/** Plan versions of the workflow's task, selectable. Rejected versions stay viewable (FR-DB-TSK-002.3). */
export function PlanVersions({ workflow, suffix = "" }: { workflow: Workflow; suffix?: string }) {
  const { source } = useDashboard();
  const versions = useAsync(async () => (source.listWorkflows ? source.listWorkflows(workflow.task_id) : null), [source.id, workflow.task_id]);
  if (!source.capabilities.listWorkflows) return <StateView kind="unavailable" what="Plan version list" gap="G-02" />;
  return (
    <Async state={versions} what="plan versions">
      {(list) => (
        <ul aria-label="Plan versions" className="flex flex-wrap gap-2 text-sm">
          {[...(list ?? [])].sort((a, b) => a.plan_version - b.plan_version).map((v) => (
            <li key={v.workflow_id}>
              <Link
                href={`/workflows/${encodeURIComponent(v.workflow_id)}${suffix}`}
                aria-current={v.workflow_id === workflow.workflow_id ? "true" : undefined}
                className={`rounded border px-2 py-0.5 ${v.workflow_id === workflow.workflow_id ? "bg-gray-800 text-white" : ""}`}
              >
                v{v.plan_version} <StatusBadge status={v.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Async>
  );
}

