import { z } from "zod";
import { KEY_RE, NODE_TYPES } from "@/domain/workflow";
import type { WorkflowService } from "@/services/workflow";
import type { Guard } from "./guard";
import { handle, json, parseJson, parseQuery, type HandlerDeps } from "./http";
const node = z.strictObject({
  key: z.string().regex(KEY_RE), type: z.enum(NODE_TYPES), title: z.string().trim().min(1).max(200),
  after: z.array(z.string().max(40)).max(20), x: z.number().min(0).max(5000), y: z.number().min(0).max(5000),
});
const saveBody = z.strictObject({ content_id: z.string().min(1).max(64), name: z.string().trim().min(1).max(100), nodes: z.array(node).min(1).max(50) });
const generateBody = z.strictObject({ confirm: z.literal(true) });
const listQuery = z.object({ content_id: z.string().min(1).max(64) });
export function createWorkflowHandlers(d: HandlerDeps & { workflow: WorkflowService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  return {
    list: (req: Request) =>
      handle(req, "GET /workflows", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, { items: d.workflow.list(parseQuery(req, listQuery).content_id) });
      }),
    save: (req: Request) =>
      handle(req, "POST /workflows", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "task.write", correlationId);
        const b = await parseJson(req, saveBody);
        return json(200, d.workflow.save(b.content_id, b.name, b.nodes, ctxOf(a)));
      }),
    get: (req: Request, id: string) =>
      handle(req, "GET /workflows/{id}", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.workflow.get(id));
      }),
    generate: (req: Request, id: string) =>
      handle(req, "POST /workflows/{id}/generate", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "task.write", correlationId);
        const b = await parseJson(req, generateBody);
        return json(200, d.workflow.generate(id, b.confirm, ctxOf(a)));
      }),
  };
}
