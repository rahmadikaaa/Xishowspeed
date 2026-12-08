"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { id } from "@/i18n/id";
import { TASK_STATUSES, type TaskStatus } from "@/domain/task";
import { callApi } from "@/lib/api";
export function TaskStatusSelect({ taskId, version, status, disabled }: { taskId: string; version: number; status: TaskStatus; disabled?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function change(to: TaskStatus) {
    let reason: string | null = null;
    if (to === "blocked") {
      reason = window.prompt("Alasan tugas terhambat:");
      if (!reason?.trim()) return;
    }
    const r = await callApi("POST", `/api/v1/tasks/${taskId}/status`, { status: to, blocked_reason: reason, expected_version: version });
    if (!r.ok) return setError(r.message);
    setError(null);
    router.refresh();
  }
  return (
    <div>
      <select aria-label="Status tugas" value={status} disabled={disabled} onChange={(e) => change(e.target.value as TaskStatus)} className="w-full rounded border px-1 py-0.5 text-xs">
        {TASK_STATUSES.map((s) => <option key={s} value={s}>{id.taskStatus[s]}</option>)}
      </select>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}