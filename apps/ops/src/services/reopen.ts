import { setContentStatus, findContent } from "@/infra/db/repositories/content";
import { insertReviewEvent } from "@/infra/db/repositories/review";
import type { Db } from "@/infra/db/connection";
/** Editing approved content sends it back to review (T-11). Returns true when it did. */
export function reopenIfApproved(db: Db, contentId: string, actor: string | null, eventId: string, now: string): boolean {
  if (findContent(db, contentId)?.status !== "approved") return false;
  setContentStatus(db, contentId, "review", now);
  insertReviewEvent(db, { id: eventId, content_id: contentId, kind: "reopened", note: "Content edited after approval.", actor, at: now });
  return true;
}