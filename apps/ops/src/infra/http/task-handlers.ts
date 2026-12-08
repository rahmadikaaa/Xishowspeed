import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/domain/task";
import type { TaskService } from "@/services/task";
import type { Guard } from "./guard";
import { handle, json, pageOf, paginationShape, parseJson, parseQuery, type HandlerDeps } from "./http";
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Invalid date.");
const fields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
  assignee_member_id: z.string().min(1).max(64).nullable(),
  priority: z.enum(TASK_PRIORITIES),
  start_date: date.nullable(),
  due_date: date.nullable(),
  is_milestone: z.boolean(),
  depends_on: z.array(z.string().min(1).max(64)).max(50),
};
const createBody = z.strictObject({ content_id: z.string().min(1).max(64), ...fields }).partial().required({ content_id: true, title: true });
const updateBody = z
  .strictObject({ ...fields, expected_version: z.number().int().min(1) })
  .partial()
  .required({ expected_version: true })
  .refine((b) => Object.keys(b).length > 1, "At least one field is required.");
const statusBody = z.strictObject({
  status: z.enum(TASK_STATUSES), blocked_reason: z.string().trim().max(500).nullable().optional(), expected_version: z.number().int().min(1),
});
const checklistBody = z.strictObject({ content_id: z.string().min(1).max(64) });
const listQuery = z.object({
  ...paginationShape, content_id: z.string().max(64).optional(), status: z.enum(TASK_STATUSES).optional(), assignee_member_id: z.string().max(64).optional(),
});
export function createTaskHandlers(d: HandlerDeps & { task: TaskService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  return {
    list: (req: Request) =>
      handle(req, "GET /tasks", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const r = d.task.list(parseQuery(req, listQuery));
        return json(200, pageOf(r.items, r.total));
      }),
    create: (req: Request) =>
      handle(req, "POST /tasks", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "task.write", correlationId);
        const { content_id, ...input } = await parseJson(req, createBody);
        return json(201, d.task.create(content_id, input as typeof input & { title: string }, ctxOf(a)));
      }),
    get: (req: Request, id: string) =>
      handle(req, "GET /tasks/{id}", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.task.get(id));
      }),
    update: (req: Request, id: string) =>
      handle(req, "PATCH /tasks/{id}", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "task.write", correlationId);
        const { expected_version, ...patch } = await parseJson(req, updateBody);
        return json(200, d.task.update(id, patch, expected_version, ctxOf(a)));
      }),
    setStatus: (req: Request, id: string) =>
      handle(req, "POST /tasks/{id}/status", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "task.write", correlationId);
        const b = await parseJson(req, statusBody);
        return json(200, d.task.setStatus(id, b.status, b.blocked_reason, b.expected_version, ctxOf(a)));
      }),
    generateChecklist: (req: Request) =>
      handle(req, "POST /tasks/debut-checklist", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "task.write", correlationId);
        return json(200, d.task.generateDebutChecklist((await parseJson(req, checklistBody)).content_id, ctxOf(a)));
      }),
  };
}