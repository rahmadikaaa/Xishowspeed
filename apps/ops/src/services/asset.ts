import { assertAssetShape } from "@/domain/asset";
import { DomainError, assertRowVersion } from "@/domain/errors";
import * as repo from "@/infra/db/repositories/asset";
import { findContent } from "@/infra/db/repositories/content";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";
export type AssetInput = Partial<repo.AssetFields>;
const view = (a: repo.AssetRow) => ({ ...a, ai_generated: a.ai_generated === 1 });
/** Asset registry (T-10): references to paths or URLs. No upload or media handling. */
export function createAssetService(d: TxDeps) {
  const now = () => d.clock.now().toISOString();
  const need = (id: string) => {
    const row = repo.findAsset(d.db, id);
    if (!row) throw new DomainError("NOT_FOUND", "Asset not found.");
    return row;
  };
  return {
    list(f: { content_id?: string; asset_type?: string; limit: number; offset: number }) {
      const r = repo.listAssets(d.db, f);
      return { items: r.items.map(view), total: r.total };
    },
    get: (id: string) => view(need(id)),
    create(contentId: string, input: AssetInput & Pick<repo.AssetFields, "name" | "asset_type" | "location">, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        if (!findContent(db, contentId)) throw new DomainError("NOT_FOUND", "Content item not found.");
        const f: repo.AssetFields = { description: "", ai_generated: false, disclosure_note: null, ...input };
        assertAssetShape(f);
        const id = d.ids.next();
        repo.insertAsset(db, id, contentId, f, ctx.actorMemberId, now());
        const after = view(repo.findAsset(db, id)!);
        return { result: after, audit: { action: "asset.create", entity: "asset", entityId: id, after } };
      });
    },
    update(id: string, patch: AssetInput, expectedVersion: number, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const row = need(id);
        assertRowVersion(row.row_version, expectedVersion);
        const f: repo.AssetFields = { ...row, ai_generated: row.ai_generated === 1, ...patch };
        assertAssetShape(f);
        repo.updateAsset(db, id, f, now());
        const after = view(repo.findAsset(db, id)!);
        return { result: after, audit: { action: "asset.update", entity: "asset", entityId: id, before: view(row), after } };
      });
    },
  };
}
export type AssetService = ReturnType<typeof createAssetService>;