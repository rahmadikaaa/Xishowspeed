import { DomainError } from "@/domain/errors";
import { openRevisions } from "@/domain/review";
import { findContent, setContentStatus } from "@/infra/db/repositories/content";
import * as repo from "@/infra/db/repositories/review";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";
/** Review notes and revision loop (T-11). Submit and approve go through content transitions, which write the history. */
export function createReviewService(d: TxDeps) {
  const now = () => d.clock.now().toISOString();
  const content = (db: TxDeps["db"], id: string) => {
    const c = findContent(db, id);
    if (!c) throw new DomainError("NOT_FOUND", "Content item not found.");
    return c;
  };
  const summary = (db: TxDeps["db"], id: string) => {
    const events = repo.listReviewEvents(db, id);
    return {
      status: content(db, id).status,
      events,
      open_revisions: openRevisions(events),
      approval: events.filter((e) => e.kind === "approved").at(-1) ?? null,
    };
  };
  const record = (id: string, kind: "note" | "revision_requested" | "revision_completed", ctx: AuditContext,
    f: { note?: string | null; request_id?: string | null; needReview: boolean; moveTo?: "in_production" }) =>
    withTransaction(d, ctx, (db) => {
      const c = content(db, id);
      if (f.needReview && c.status !== "review") throw new DomainError("INVALID_STATE_TRANSITION", "The content item is not in review.");
      const eventId = d.ids.next();
      repo.insertReviewEvent(db, { id: eventId, content_id: id, kind, note: f.note, request_id: f.request_id, actor: ctx.actorMemberId, at: now() });
      if (f.moveTo) setContentStatus(db, id, f.moveTo, now());
      return { result: summary(db, id), audit: { action: `review.${kind}`, entity: "content_item", entityId: id, after: repo.findReviewEvent(db, eventId) } };
    });
  return {
    get: (id: string) => summary(d.db, id),
    addNote: (id: string, note: string, ctx: AuditContext) => record(id, "note", ctx, { note, needReview: true }),
    /** Sends the item back to production until the revision is marked completed. */
    requestRevision: (id: string, note: string, ctx: AuditContext) =>
      record(id, "revision_requested", ctx, { note, needReview: true, moveTo: "in_production" }),
    completeRevision(id: string, requestId: string, note: string | null, ctx: AuditContext) {
      const ev = repo.findReviewEvent(d.db, requestId);
      if (!ev || ev.content_id !== id || ev.kind !== "revision_requested") throw new DomainError("NOT_FOUND", "Revision request not found.");
      if (!openRevisions(repo.listReviewEvents(d.db, id)).some((e) => e.id === requestId)) {
        throw new DomainError("CONFLICT", "This revision is already completed.");
      }
      return record(id, "revision_completed", ctx, { note, request_id: requestId, needReview: false });
    },
  };
}
export type ReviewService = ReturnType<typeof createReviewService>;