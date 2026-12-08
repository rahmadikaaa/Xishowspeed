import { DomainError } from "./errors";
export const TASK_STATUSES = ["todo", "in_progress", "blocked", "review", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
/** The debut checklist (T-09). Keys make generation idempotent. */
export const DEBUT_CHECKLIST: readonly { key: string; title: string }[] = [
  { key: "debut-01", title: "Finalisasi naskah Scene 2 sampai 4" },
  { key: "debut-02", title: "Verifikasi statistik Indonesia" },
  { key: "debut-03", title: "Selesaikan storyboard" },
  { key: "debut-04", title: "Siapkan daftar footage dan visual AI" },
  { key: "debut-05", title: "Rekam voice-over" },
  { key: "debut-06", title: "Pilih musik dan sound design" },
  { key: "debut-07", title: "Rekam opening dan ending" },
  { key: "debut-08", title: "Edit video" },
  { key: "debut-09", title: "Siapkan subtitle bahasa Inggris" },
  { key: "debut-10", title: "Review video final" },
];
/** Any move between statuses is allowed; `blocked` needs a reason and `done` records the completion time. */
export function applyStatus(to: TaskStatus, blockedReason: string | null | undefined, nowIso: string) {
  if (to === "blocked" && !blockedReason?.trim()) throw new DomainError("VALIDATION_ERROR", "A blocked task needs a reason.");
  return {
    status: to,
    blocked_reason: to === "blocked" ? blockedReason!.trim() : null,
    completed_at: to === "done" ? nowIso : null,
  };
}
/** True when adding `taskId -> deps` would close a loop. `existing` maps a task to what it depends on. */
export function createsCycle(existing: ReadonlyMap<string, readonly string[]>, taskId: string, deps: readonly string[]): boolean {
  const seen = new Set<string>();
  const stack = [...deps];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === taskId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(existing.get(id) ?? []));
  }
  return false;
}
const DAY = 86_400_000;
const dayNo = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY);
/** Inclusive days between start and due. A task with one date counts as one day; with none, null. */
export function durationDays(start: string | null, due: string | null): number | null {
  const a = start ?? due;
  const b = due ?? start;
  return a && b ? dayNo(b) - dayNo(a) + 1 : null;
}
export interface TimelineTask {
  id: string; code: string; title: string; status: TaskStatus; start_date: string | null; due_date: string | null;
  is_milestone: boolean; depends_on: string[];
}
export interface TimelineRow extends TimelineTask { offset_pct: number; width_pct: number }
/**
 * Lightweight Gantt layout: each scheduled task becomes a bar positioned as a percentage of the overall span.
 * No scheduling engine: dates come from the user, and dependencies are shown, not enforced.
 */
export function buildTimeline(tasks: readonly TimelineTask[]) {
  const scheduled = tasks.filter((t) => t.start_date ?? t.due_date);
  const unscheduled = tasks.filter((t) => !(t.start_date ?? t.due_date));
  if (!scheduled.length) return { start: null, end: null, days: 0, rows: [] as TimelineRow[], unscheduled };
  const from = (t: TimelineTask) => dayNo((t.start_date ?? t.due_date)!);
  const to = (t: TimelineTask) => dayNo((t.due_date ?? t.start_date)!);
  const min = Math.min(...scheduled.map(from));
  const max = Math.max(...scheduled.map(to));
  const days = max - min + 1;
  const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
  const rows = scheduled
    .map((t) => ({
      ...t,
      offset_pct: ((from(t) - min) / days) * 100,
      width_pct: ((t.is_milestone ? 1 : to(t) - from(t) + 1) / days) * 100,
    }))
    .sort((a, b) => a.offset_pct - b.offset_pct || a.code.localeCompare(b.code));
  return { start: iso(min), end: iso(max), days, rows, unscheduled };
}