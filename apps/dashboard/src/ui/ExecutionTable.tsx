import type { Execution } from "@/model/runtime";
import { StatusBadge } from "./StatusBadge";

/** Executions of a task or step (FR-DB-TSK-001.2, FR-DB-EXG-003.3). All text is rendered as text. */
export function ExecutionTable({ executions, detailed = false }: { executions: Execution[]; detailed?: boolean }) {
  if (executions.length === 0) return <p className="text-sm text-gray-700">No executions found.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr>
          <th>Id</th><th>Agent</th><th>Status</th><th>Attempt</th><th>Started</th><th>Completed</th><th>Error</th>
          {detailed && <th>Loaded skills</th>}
        </tr>
      </thead>
      <tbody>
        {executions.map((e) => (
          <tr key={e.execution_id}>
            <td>{e.execution_id}</td>
            <td>{e.agent_id}</td>
            <td><StatusBadge status={e.status} /></td>
            <td>{e.attempt}</td>
            <td>{e.started_at ?? "unavailable"}</td>
            <td>{e.completed_at ?? "unavailable"}</td>
            <td>{detailed ? [e.error_code, e.error_message].filter(Boolean).join(": ") : e.error_code ?? ""}</td>
            {detailed && <td>{e.loaded_skills.map((s) => `${s.skill_id}@${s.skill_version}`).join(", ") || "none"}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}