const ICON: Record<string, string> = {
  completed: "✔", done: "✔", active: "●", approved: "✔", ok: "✔", verified: "✔",
  failed: "✖", rejected: "✖", cancelled: "⊘", skipped: "⊘", disabled: "⊘",
  running: "▶", in_progress: "▶", pending: "…", awaiting_approval: "…", not_started: "○",
  blocked: "⛔", waiting: "⏳",
};
const COLOR: Record<string, string> = {
  completed: "bg-green-100 text-green-900", done: "bg-green-100 text-green-900", active: "bg-green-100 text-green-900",
  approved: "bg-green-100 text-green-900", ok: "bg-green-100 text-green-900", verified: "bg-green-100 text-green-900",
  failed: "bg-red-100 text-red-900", rejected: "bg-red-100 text-red-900", blocked: "bg-red-100 text-red-900",
  running: "bg-blue-100 text-blue-900", in_progress: "bg-blue-100 text-blue-900",
  waiting: "bg-amber-100 text-amber-900", pending: "bg-gray-100 text-gray-800",
};

/** Status as text plus icon plus color, never color alone (NFR-DB-005.2). Unknown statuses render as received. */
export function StatusBadge({ status, display }: { status: string; display?: boolean }) {
  return (
    <span
      data-status={status}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs ${COLOR[status] ?? "bg-gray-100 text-gray-800"}`}
      title={display ? "Display state derived by the Dashboard, not a Core status" : undefined}
    >
      <span aria-hidden="true">{ICON[status] ?? "•"}</span>
      <span>{status}</span>
    </span>
  );
}