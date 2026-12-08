import { buildTimeline, type TimelineTask } from "@/domain/task";
import { id } from "@/i18n/id";
const BAR: Record<string, string> = { todo: "bg-neutral-400", in_progress: "bg-blue-500", blocked: "bg-red-500", review: "bg-amber-500", done: "bg-green-600" };
/** Lightweight timeline: one bar per scheduled task on a shared date axis. Dependencies are listed, not drawn or enforced. */
export function GanttChart({ tasks }: { tasks: readonly (TimelineTask & { duration_days?: number | null })[] }) {
  const tl = buildTimeline(tasks);
  const code = new Map(tasks.map((t) => [t.id, t.code]));
  return (
    <div data-testid="gantt" className="text-sm">
      {tl.rows.length === 0 ? (
        <p className="text-neutral-600">Belum ada tugas dengan tanggal. Isi tanggal mulai atau tenggat untuk melihat timeline.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-neutral-600">{tl.start} sampai {tl.end} ({tl.days} hari)</p>
          <ul className="grid gap-1">
            {tl.rows.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(8rem,14rem)_1fr] items-center gap-2" data-testid={`gantt-row-${r.code}`}>
                <span className="truncate" title={r.title}>
                  {r.code} {r.title}
                  {r.depends_on.length > 0 && <span className="block text-xs text-neutral-500">setelah {r.depends_on.map((d) => code.get(d) ?? "?").join(", ")}</span>}
                </span>
                <span className="relative block h-5 rounded bg-neutral-100">
                  <span
                    title={`${r.start_date ?? r.due_date} → ${r.due_date ?? r.start_date} · ${id.taskStatus[r.status]}`}
                    className={`absolute top-0 h-5 ${r.is_milestone ? "w-3 rotate-45 rounded-sm" : "rounded"} ${BAR[r.status]}`}
                    style={{ left: `${r.offset_pct}%`, width: r.is_milestone ? undefined : `${Math.max(r.width_pct, 1.5)}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {tl.unscheduled.length > 0 && (
        <p className="mt-3 text-xs text-neutral-600">Belum dijadwalkan: {tl.unscheduled.map((t) => t.code).join(", ")}</p>
      )}
    </div>
  );
}