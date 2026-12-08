import { id, label } from "@/i18n/id";
import { TASK_STATUSES } from "@/domain/task";
import type { TaskView } from "@/services/task";
import { TaskStatusSelect } from "./TaskStatusSelect";
/** Five columns, one per task status. Status changes go through the API; the server enforces the rules. */
export function KanbanBoard({ tasks, members, canWrite }: { tasks: readonly TaskView[]; members: Readonly<Record<string, string>>; canWrite: boolean }) {
  return (
    <div className="grid gap-3 md:grid-cols-5" data-testid="kanban">
      {TASK_STATUSES.map((s) => {
        const col = tasks.filter((t) => t.status === s);
        return (
          <section key={s} aria-label={id.taskStatus[s]} className="rounded border bg-neutral-50 p-2">
            <h3 className="mb-2 text-sm font-semibold">{id.taskStatus[s]} <span className="text-neutral-500">({col.length})</span></h3>
            <ul className="grid gap-2">
              {col.map((t) => (
                <li key={t.id} className="rounded border bg-white p-2 text-sm">
                  <p className="text-xs text-neutral-500">{t.code}{t.is_milestone ? " · Milestone" : ""} · {label(id.priority, t.priority)}</p>
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-neutral-600">
                    {t.assignee_member_id ? members[t.assignee_member_id] ?? "?" : "Belum ditugaskan"}
                    {t.due_date ? ` · tenggat ${t.due_date}` : ""}
                  </p>
                  {t.blocked_reason && <p className="text-xs text-red-700">Terhambat: {t.blocked_reason}</p>}
                  <div className="mt-1"><TaskStatusSelect taskId={t.id} version={t.row_version} status={t.status} disabled={!canWrite} /></div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}