export const REVIEW_KINDS = ["submitted", "note", "revision_requested", "revision_completed", "approved", "reopened"] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];
/** Revision requests with no matching `revision_completed` event. */
export function openRevisions<T extends { id: string; kind: string; request_id: string | null }>(events: readonly T[]): T[] {
  const done = new Set(events.filter((e) => e.kind === "revision_completed").map((e) => e.request_id));
  return events.filter((e) => e.kind === "revision_requested" && !done.has(e.id));
}