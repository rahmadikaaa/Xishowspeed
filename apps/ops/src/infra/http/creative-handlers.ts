import { z } from "zod";
import { CREATIVE_KINDS } from "@/domain/creative";
import type { CreativeService } from "@/services/creative";
import type { Guard } from "./guard";
import { handle, json, pageOf, parseJson, parseQuery, type HandlerDeps } from "./http";
const text = (max: number) => z.string().trim().min(1).max(max);
const url = z.string().trim().max(2000).refine((v) => /^https?:\/\/\S+$/i.test(v), "Must be an http(s) URL.");
const fields = {
  kind: z.enum(CREATIVE_KINDS),
  scene_no: z.number().int().min(1).max(6),
  title: text(200),
  body: z.string().max(8000),
  url: url.nullable(),
  status: z.enum(["draft", "proposed"]),
  position: z.number().int().min(0).max(10000),
};
const createBody = z.strictObject(fields).partial({ scene_no: true, body: true, url: true, status: true, position: true });
const { kind: _kind, ...patchFields } = fields;
void _kind;
const updateBody = z
  .strictObject({ ...patchFields, expected_version: z.number().int().min(1) })
  .partial()
  .required({ expected_version: true })
  .refine((b) => Object.keys(b).length > 1, "At least one field is required.");
const listQuery = z.object({ kind: z.enum(CREATIVE_KINDS).optional() });
export function createCreativeHandlers(d: HandlerDeps & { creative: CreativeService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  return {
    list: (req: Request, contentId: string) =>
      handle(req, "GET /content/{id}/creative", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const items = d.creative.list(contentId, parseQuery(req, listQuery).kind);
        return json(200, pageOf(items, items.length));
      }),
    create: (req: Request, contentId: string) =>
      handle(req, "POST /content/{id}/creative", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        return json(201, d.creative.create(contentId, await parseJson(req, createBody), ctxOf(a)));
      }),
    get: (req: Request, id: string) =>
      handle(req, "GET /creative/{id}", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.creative.get(id));
      }),
    update: (req: Request, id: string) =>
      handle(req, "PATCH /creative/{id}", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        const { expected_version, ...patch } = await parseJson(req, updateBody);
        return json(200, d.creative.update(id, patch, expected_version, ctxOf(a)));
      }),
    approve: (req: Request, id: string) =>
      handle(req, "POST /creative/{id}/approve", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.approve", correlationId);
        return json(200, d.creative.approve(id, ctxOf(a)));
      }),
  };
}