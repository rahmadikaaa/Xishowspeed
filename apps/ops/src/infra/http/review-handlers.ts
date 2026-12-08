import { z } from "zod";
import type { ReviewService } from "@/services/review";
import type { Guard } from "./guard";
import { handle, json, parseJson, type HandlerDeps } from "./http";
const noteBody = z.strictObject({ note: z.string().trim().min(1).max(2000) });
const completeBody = z.strictObject({ request_id: z.string().min(1).max(64), note: z.string().trim().max(2000).nullable().optional() });
export function createReviewHandlers(d: HandlerDeps & { review: ReviewService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  return {
    get: (req: Request, id: string) =>
      handle(req, "GET /content/{id}/review", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.review.get(id));
      }),
    addNote: (req: Request, id: string) =>
      handle(req, "POST /content/{id}/review/notes", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        return json(201, d.review.addNote(id, (await parseJson(req, noteBody)).note, ctxOf(a)));
      }),
    requestRevision: (req: Request, id: string) =>
      handle(req, "POST /content/{id}/review/revisions", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        return json(201, d.review.requestRevision(id, (await parseJson(req, noteBody)).note, ctxOf(a)));
      }),
    completeRevision: (req: Request, id: string) =>
      handle(req, "POST /content/{id}/review/revisions/complete", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "content.write", correlationId);
        const b = await parseJson(req, completeBody);
        return json(200, d.review.completeRevision(id, b.request_id, b.note ?? null, ctxOf(a)));
      }),
  };
}