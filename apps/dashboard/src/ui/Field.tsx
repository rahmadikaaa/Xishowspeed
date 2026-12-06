import type { ReactNode } from "react";

/** Label and value. A missing value shows "unavailable" (FR-DB-INT-002.2). */
export function Field({ label, children }: { label: string; children?: ReactNode }) {
  const empty = children === undefined || children === null || children === "";
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 py-0.5 text-sm">
      <dt className="text-gray-600">{label}</dt>
      <dd className="break-words">{empty ? <span className="text-gray-500">unavailable</span> : children}</dd>
    </div>
  );
}

export function Json({ value }: { value: unknown }) {
  if (value === undefined) return <span className="text-gray-500">unavailable</span>;
  return <pre className="max-h-48 overflow-auto rounded bg-gray-50 p-2 text-xs">{JSON.stringify(value, null, 2)}</pre>;
}