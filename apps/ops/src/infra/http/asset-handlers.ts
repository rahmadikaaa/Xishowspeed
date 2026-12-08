import { z } from "zod";
import { ASSET_TYPES } from "@/domain/asset";
import type { AssetService } from "@/services/asset";
import type { Guard } from "./guard";
import { handle, json, pageOf, paginationShape, parseJson, parseQuery, type HandlerDeps } from "./http";
const fields = {
  name: z.string().trim().min(1).max(200),
  asset_type: z.enum(ASSET_TYPES),
  description: z.string().trim().max(2000),
  // A local path or an http(s) URL. Never opened by the server.
  location: z.string().trim().min(1).max(2000),
  ai_generated: z.boolean(),
  disclosure_note: z.string().trim().max(1000).nullable(),
};
const createBody = z.strictObject({ content_id: z.string().min(1).max(64), ...fields })
  .partial().required({ content_id: true, name: true, asset_type: true, location: true });
const updateBody = z
  .strictObject({ ...fields, expected_version: z.number().int().min(1) })
  .partial()
  .required({ expected_version: true })
  .refine((b) => Object.keys(b).length > 1, "At least one field is required.");
const listQuery = z.object({ ...paginationShape, content_id: z.string().max(64).optional(), asset_type: z.enum(ASSET_TYPES).optional() });
export function createAssetHandlers(d: HandlerDeps & { asset: AssetService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  return {
    list: (req: Request) =>
      handle(req, "GET /assets", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const r = d.asset.list(parseQuery(req, listQuery));
        return json(200, pageOf(r.items, r.total));
      }),
    create: (req: Request) =>
      handle(req, "POST /assets", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "asset.write", correlationId);
        const { content_id, ...input } = await parseJson(req, createBody);
        return json(201, d.asset.create(content_id, input as typeof input & { name: string; asset_type: (typeof ASSET_TYPES)[number]; location: string }, ctxOf(a)));
      }),
    get: (req: Request, id: string) =>
      handle(req, "GET /assets/{id}", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.asset.get(id));
      }),
    update: (req: Request, id: string) =>
      handle(req, "PATCH /assets/{id}", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "asset.write", correlationId);
        const { expected_version, ...patch } = await parseJson(req, updateBody);
        return json(200, d.asset.update(id, patch, expected_version, ctxOf(a)));
      }),
  };
}