import { nextContentStatus, type ContentStatus } from "@/domain/content";
import { DomainError, assertRowVersion } from "@/domain/errors";
import * as repo from "@/infra/db/repositories/content";
import { insertReviewEvent, listReviewEvents } from "@/infra/db/repositories/review";
import { openRevisions } from "@/domain/review";
import { reopenIfApproved } from "@/services/reopen";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";

export type ContentPatch = Partial<repo.ContentFields>;

/** Content items (T-07). Canon is not touched here: dialogue lives in canon_item, which has no write path. */
export function createContentService(d: TxDeps) {
  const need = (id: string) => {
    const row = repo.findContent(d.db, id);
    if (!row) throw new DomainError("NOT_FOUND", "Content item not found.");
    return row;
  };
  const checkOwner = (db: TxDeps["db"], id: string | null) => {
    if (id && !repo.activeMemberExists(db, id)) throw new DomainError("VALIDATION_ERROR", "Owner must be an active member.");
  };
  const now = () => d.clock.now().toISOString();

  return {
    list: (f: { status?: string; limit: number; offset: number }) => repo.listContent(d.db, f),
    get: need,

    create(input: Partial<repo.ContentFields> & Pick<repo.ContentFields, "title" | "content_type">, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const fields: repo.ContentFields = {
          description: "", creative_brief: "", target_platform: null, format: null, owner_member_id: ctx.actorMemberId, ...input,
        };
        checkOwner(db, fields.owner_member_id);
        const id = d.ids.next();
        repo.insertContent(db, id, fields, ctx.actorMemberId!, now());
        const after = repo.findContent(db, id)!;
        return { result: after, audit: { action: "content.create", entity: "content_item", entityId: id, after } };
      });
    },

    update(id: string, patch: ContentPatch, expectedVersion: number, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const before = need(id);
        assertRowVersion(before.row_version, expectedVersion);
        const fields: repo.ContentFields = { ...before, ...patch };
        checkOwner(db, fields.owner_member_id);
        repo.updateContent(db, id, fields, now());
        reopenIfApproved(db, id, ctx.actorMemberId, d.ids.next(), now());
        const after = repo.findContent(db, id)!;
        return { result: after, audit: { action: "content.update", entity: "content_item", entityId: id, before, after } };
      });
    },

    transition(id: string, to: ContentStatus, expectedVersion: number, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const before = need(id);
        assertRowVersion(before.row_version, expectedVersion);
        const next = nextContentStatus(before.status, to);
        if (next === "review" && openRevisions(listReviewEvents(db, id)).length) {
          throw new DomainError("GUARD_FAILED", "Complete the open revision requests before submitting for review.");
        }
        repo.setContentStatus(db, id, next, now());
        // Review history keeps who submitted and who approved, and when.
        if (next === "review" || next === "approved") {
          insertReviewEvent(db, { id: d.ids.next(), content_id: id, kind: next === "review" ? "submitted" : "approved", actor: ctx.actorMemberId, at: now() });
        }
        const after = repo.findContent(db, id)!;
        return { result: after, audit: { action: "content.transition", entity: "content_item", entityId: id, before, after } };
      });
    },
  };
}
export type ContentService = ReturnType<typeof createContentService>;
