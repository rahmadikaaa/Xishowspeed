import { assertCreativeShape } from "@/domain/creative";
import { DomainError, assertRowVersion } from "@/domain/errors";
import { findContent } from "@/infra/db/repositories/content";
import * as repo from "@/infra/db/repositories/creative";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";
import { reopenIfApproved } from "./reopen";
export type CreativeInput = Partial<Pick<repo.CreativeFields, "scene_no" | "body" | "url" | "status" | "position">> &
  Pick<repo.CreativeFields, "kind" | "title">;
export type CreativePatch = Partial<Pick<repo.CreativeFields, "title" | "body" | "url" | "status" | "position" | "scene_no">>;
/** Creative workspace (T-08). Approved items are read-only; canon is never touched from here. */
export function createCreativeService(d: TxDeps) {
  const need = (id: string) => {
    const row = repo.findCreative(d.db, id);
    if (!row) throw new DomainError("NOT_FOUND", "Creative item not found.");
    return row;
  };
  const now = () => d.clock.now().toISOString();
  const checkScene = (db: TxDeps["db"], contentId: string, f: repo.CreativeFields, exceptId?: string) => {
    assertCreativeShape(f);
    if (f.scene_no !== null && repo.sceneTaken(db, contentId, f.scene_no, exceptId)) {
      throw new DomainError("CONFLICT", `Scene ${f.scene_no} already exists for this content item.`);
    }
  };
  return {
    list: (contentId: string, kind?: string) => {
      if (!findContent(d.db, contentId)) throw new DomainError("NOT_FOUND", "Content item not found.");
      return repo.listCreative(d.db, contentId, kind);
    },
    get: need,
    create(contentId: string, input: CreativeInput, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        if (!findContent(db, contentId)) throw new DomainError("NOT_FOUND", "Content item not found.");
        const f: repo.CreativeFields = {
          scene_no: null, body: "", url: null, position: repo.nextPosition(db, contentId),
          ...input, status: input.kind === "reference" ? "reference" : input.status ?? "draft",
        };
        if (f.status === "approved") throw new DomainError("VALIDATION_ERROR", "Items are approved through the approve action.");
        checkScene(db, contentId, f);
        const id = d.ids.next();
        repo.insertCreative(db, id, contentId, f, ctx.actorMemberId, now());
        reopenIfApproved(db, contentId, ctx.actorMemberId, d.ids.next(), now());
        const after = repo.findCreative(db, id)!;
        return { result: after, audit: { action: "creative.create", entity: "creative_item", entityId: id, after } };
      });
    },
    update(id: string, patch: CreativePatch, expectedVersion: number, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const before = need(id);
        assertRowVersion(before.row_version, expectedVersion);
        const textEdit = ["title", "body", "url", "status", "scene_no"].some((k) => k in patch);
        if (before.status === "approved" && textEdit) {
          throw new DomainError("LOCKED_CANON_ITEM", "Approved creative text is read-only. Only its position can change.");
        }
        const f: repo.CreativeFields = { ...before, ...patch };
        if (f.status === "approved" && before.status !== "approved") throw new DomainError("VALIDATION_ERROR", "Items are approved through the approve action.");
        checkScene(db, before.content_id, f, id);
        repo.updateCreative(db, id, f, now());
        if (before.status !== "approved") reopenIfApproved(db, before.content_id, ctx.actorMemberId, d.ids.next(), now());
        const after = repo.findCreative(db, id)!;
        return { result: after, audit: { action: "creative.update", entity: "creative_item", entityId: id, before, after } };
      });
    },
    approve(id: string, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const before = need(id);
        if (before.status !== "draft" && before.status !== "proposed") {
          throw new DomainError("INVALID_STATE_TRANSITION", `A ${before.status} item cannot be approved.`);
        }
        repo.approveCreative(db, id, ctx.actorMemberId!, now());
        const after = repo.findCreative(db, id)!;
        return { result: after, audit: { action: "creative.approve", entity: "creative_item", entityId: id, before, after } };
      });
    },
  };
}
export type CreativeService = ReturnType<typeof createCreativeService>;