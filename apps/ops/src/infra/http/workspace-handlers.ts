import { z } from "zod";
import type { WorkspaceService } from "@/services/workspace";
import type { Guard } from "./guard";
import { handle, json, pageOf, paginationShape, parseJson, parseQuery, type HandlerDeps } from "./http";

const text = (max: number) => z.string().trim().min(1).max(max);

const projectBody = z
  .strictObject({
    name: text(200), identity_line: text(500), background: text(5000), objective_a: text(2000),
    objective_b: text(2000), success_definition: text(2000), status: text(50),
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "At least one field is required.");
const canonQuery = z.object({
  ...paginationShape,
  category: z.enum(["dialogue", "scene_order", "format", "scene_note", "guardrail", "open_item"]).optional(),
  scene_no: z.coerce.number().int().min(1).max(6).optional(),
  status: z.enum(["confirmed", "draft", "open", "proposed"]).optional(),
});
const guardrailQuery = z.object({ ...paginationShape, area: z.enum(["all", "debut", "publishing", "community"]).optional() });

export function createWorkspaceHandlers(d: HandlerDeps & { workspace: WorkspaceService; guard: Guard }) {
  const ws = d.workspace;
  // GET routes: permission `read`, then run.
  const read = (route: string, run: (req: Request, id: string) => unknown) => (req: Request, id = "") =>
    handle(req, route, d, async ({ correlationId }) => {
      d.guard.requirePermission(req, "read", correlationId);
      return json(200, await run(req, id));
    });
  const list = <Q extends { limit: number; offset: number }>(
    route: string, schema: z.ZodType<Q>, run: (q: Q) => { items: unknown[]; total: number },
  ) => read(route, (req) => {
    const r = run(parseQuery(req, schema));
    return pageOf(r.items, r.total);
  });

  return {
    getProject: read("GET /project", () => ws.getProject()),
    getOverview: read("GET /project/overview", () => ws.overview()),
    updateProject: (req: Request) =>
      handle(req, "PATCH /project", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "project.write", correlationId);
        const ctx = { actorMemberId: a.memberId, correlationId: a.correlationId };
        return json(200, ws.updateProject(await parseJson(req, projectBody), ctx));
      }),
    listCanon: list("GET /canon", canonQuery, (q) => ws.listCanon(q)),
    getCanon: read("GET /canon/{id}", (_r, id) => ws.getCanon(id)),
    listGuardrails: list("GET /guardrails", guardrailQuery, (q) => ws.listGuardrails(q)),
  };
}
