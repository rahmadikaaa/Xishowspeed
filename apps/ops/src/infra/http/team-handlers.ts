import { z } from "zod";
import type { TeamService } from "@/services/team";
import type { Guard } from "./guard";
import { handle, json, pageOf, paginationShape, parseJson, parseQuery, type HandlerDeps } from "./http";

const text = (max: number) => z.string().trim().min(1).max(max);
const createMemberBody = z.strictObject({ display_name: text(100), contact_note: z.string().max(500).nullable().optional() });
const updateMemberBody = z
  .strictObject({ display_name: text(100), contact_note: z.string().max(500).nullable(), active: z.boolean() })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "At least one field is required.");
const credentialsBody = z.strictObject({
  username: z.string().min(1).max(64),
  system_role: z.enum(["owner", "contributor", "viewer"]),
  password: z.string().min(1).max(256),
});
const roleBody = z.strictObject({
  code: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),
  name: text(100),
  description: text(500),
});
const proposeBody = z.strictObject({
  member_id: z.string().min(1).max(64),
  project_role_id: z.string().min(1).max(64),
  note: z.string().max(500).nullable().optional(),
});
const listQuery = z.object({
  ...paginationShape,
  member_id: z.string().max(64).optional(),
  status: z.enum(["proposed", "confirmed", "declined", "ended"]).optional(),
});
const pageQuery = z.object(paginationShape);

export function createTeamHandlers(d: HandlerDeps & { team: TeamService; guard: Guard }) {
  const ctxOf = (a: { memberId: string; correlationId: string }) => ({ actorMemberId: a.memberId, correlationId: a.correlationId });
  const decision = (route: string, run: (id: string, ctx: ReturnType<typeof ctxOf>) => unknown) => (req: Request, id: string) =>
    handle(req, route, d, async ({ correlationId }) =>
      json(200, run(id, ctxOf(d.guard.requirePermission(req, "role.decide", correlationId)))));

  return {
    listMembers: (req: Request) =>
      handle(req, "GET /members", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const r = d.team.listMembers(parseQuery(req, pageQuery));
        return json(200, pageOf(r.items, r.total));
      }),
    createMember: (req: Request) =>
      handle(req, "POST /members", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "member.write", correlationId);
        const b = await parseJson(req, createMemberBody);
        return json(201, d.team.createMember({ displayName: b.display_name, contactNote: b.contact_note ?? null }, ctxOf(a)));
      }),
    updateMember: (req: Request, id: string) =>
      handle(req, "PATCH /members/{id}", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "member.write", correlationId);
        const b = await parseJson(req, updateMemberBody);
        return json(200, d.team.updateMember(id, { displayName: b.display_name, contactNote: b.contact_note, active: b.active }, ctxOf(a)));
      }),
    setCredentials: (req: Request, id: string) =>
      handle(req, "PUT /members/{id}/credentials", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "member.write", correlationId);
        const b = await parseJson(req, credentialsBody);
        return json(200, await d.team.setCredentials(id, { username: b.username, systemRole: b.system_role, password: b.password }, ctxOf(a)));
      }),
    listProjectRoles: (req: Request) =>
      handle(req, "GET /project-roles", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const items = d.team.listProjectRoles();
        return json(200, pageOf(items, items.length));
      }),
    createProjectRole: (req: Request) =>
      handle(req, "POST /project-roles", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "member.write", correlationId);
        return json(201, d.team.createProjectRole(await parseJson(req, roleBody), ctxOf(a)));
      }),
    listAssignments: (req: Request) =>
      handle(req, "GET /role-assignments", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        const q = parseQuery(req, listQuery);
        const r = d.team.listAssignments({ memberId: q.member_id, status: q.status, limit: q.limit, offset: q.offset });
        return json(200, pageOf(r.items, r.total));
      }),
    proposeAssignment: (req: Request) =>
      handle(req, "POST /role-assignments", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "role.propose", correlationId);
        const b = await parseJson(req, proposeBody);
        return json(201, d.team.proposeAssignment({ memberId: b.member_id, projectRoleId: b.project_role_id, note: b.note ?? null }, ctxOf(a)));
      }),
    confirmAssignment: decision("POST /role-assignments/{id}/confirm", (id, c) => d.team.confirmAssignment(id, c)),
    declineAssignment: decision("POST /role-assignments/{id}/decline", (id, c) => d.team.declineAssignment(id, c)),
    endAssignment: decision("POST /role-assignments/{id}/end", (id, c) => d.team.endAssignment(id, c)),
    responsibility: (req: Request) =>
      handle(req, "GET /responsibility", d, async ({ correlationId }) => {
        d.guard.requirePermission(req, "read", correlationId);
        return json(200, d.team.responsibility());
      }),
  };
}
