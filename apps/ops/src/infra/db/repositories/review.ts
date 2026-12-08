import type { ReviewKind } from "@/domain/review";
import type { Db } from "@/infra/db/connection";
export interface ReviewEventRow {
  id: string; content_id: string; kind: ReviewKind; note: string | null; request_id: string | null;
  actor_member_id: string | null; actor_name: string | null; at: string;
}
export const listReviewEvents = (db: Db, contentId: string) =>
  db
    .prepare(
      `SELECT e.*, m.display_name AS actor_name FROM review_event e LEFT JOIN member m ON m.id = e.actor_member_id
       WHERE e.content_id = ? ORDER BY e.at, e.rowid`,
    )
    .all(contentId) as ReviewEventRow[];
export const findReviewEvent = (db: Db, id: string) =>
  db.prepare("SELECT *, NULL AS actor_name FROM review_event WHERE id = ?").get(id) as ReviewEventRow | undefined;
export function insertReviewEvent(
  db: Db, e: { id: string; content_id: string; kind: ReviewKind; note?: string | null; request_id?: string | null; actor: string | null; at: string },
): void {
  db.prepare("INSERT INTO review_event (id, content_id, kind, note, request_id, actor_member_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(e.id, e.content_id, e.kind, e.note ?? null, e.request_id ?? null, e.actor, e.at);
}