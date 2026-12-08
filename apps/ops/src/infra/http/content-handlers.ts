import { z } from "zod";
import { CONTENT_STATUSES } from "@/domain/content";
import type { ContentService } from "@/services/content";
import type { Guard } from "./guard";
import { handle, json, pageOf, paginationShape, parseJson, parseQuery, type HandlerDeps } from "./http";

const text = (max: number) => z.string().trim().min(1).max(max);
const fields = {
  title: text(200),
  content_type: z.enum(["debut_video", "video_clip", "short", "reel", "story", "post", "behind_the_scenes", "follow_up_video"]),
  description: z.string().trim().max(5000),
  creative_brief: z.string().trim().max(5000),
  target_platform: z.enum(["tiktok", "instagram", "youtube"]).nullable(),
  format: z.string().trim().max(100).nullable(),
  owner_member_id: z.string().min(1).max(64),
};
const createBody = z.strictObject(fields).partial({
  description: true, creative_brief: true, target_platform: true, format: true, owner_member_id: true,
});
const updateBody = z
  .strictObject({ ...fields, expected_version: z.number().int().min(1) })
  .partial()
  .required({ expected_version: true })
  .refine((b) => Object.keys(b).length > 1, "At least one field is required.");
const transitionBody = z.strictObject({ to: z.enum(CONTENT_STATUSES), expected_version: z.number().int().min(1) });
const listQuery = z.object({ ...paginationShape, status: z.enum(CONTENT_STATUSES).optional() });

export function createContentHandlers(d: HandlerDeps & { content: ContentService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  return {
    list: (req: Request) =>
      handle(req, "GET /content", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const r = d.content.list(parseQuery(req, listQuery));
        return json(200, pageOf(r.items, r.total));
      }),
    get: (req: Request, id: string) =>
      handle(req, "GET /content/{id}", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.content.get(id));
      }),
    create: (req: Request) =>
      handle(req, "POST /content", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        return json(201, d.content.create(await parseJson(req, createBody), ctxOf(a)));
      }),
    update: (req: Request, id: string) =>
      handle(req, "PATCH /content/{id}", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        const { expected_version, ...patch } = await parseJson(req, updateBody);
        return json(200, d.content.update(id, patch, expected_version, ctxOf(a)));
      }),
    transition: (req: Request, id: string) =>
      handle(req, "POST /content/{id}/transition", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        const b = await parseJson(req, transitionBody);
        // Approval is the owner's call (T-11 builds the review flow on top of this).
        if (b.to === "approved") d.guard.requirePermission(req, "content.approve", correlationId);
        return json(200, d.content.transition(id, b.to, b.expected_version, ctxOf(a)));
      }),
  };
}
