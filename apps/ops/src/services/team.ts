import { DomainError } from "@/domain/errors";
import { transitionAssignment, type AssignmentAction } from "@/domain/team";
import { hashPassword, passwordPolicyError } from "@/infra/auth/password";
import type { SystemRole } from "@/infra/auth/permissions";
import * as repo from "@/infra/db/repositories/team";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";
import { normalizeUsername } from "@/services/auth";

const USERNAME_RE = /^[a-z0-9._-]{3,64}$/;
const notFound = (what: string) => new DomainError("NOT_FOUND", `${what} not found.`);
type Page = { limit: number; offset: number };

export function createTeamService(d: TxDeps) {
  const getMember = (id: string) => repo.findMember(d.db, id) ?? (() => { throw notFound("Member"); })();
  const getAssignment = (id: string) => repo.findAssignment(d.db, id) ?? (() => { throw notFound("Role assignment"); })();
  const now = () => d.clock.now().toISOString();

  function decide(id: string, action: AssignmentAction, ctx: AuditContext) {
    return withTransaction(d, ctx, (db) => {
      const before = getAssignment(id);
      const status = transitionAssignment(before.status, action);
      repo.decideAssignment(db, { id, status, by: ctx.actorMemberId!, at: now() });
      const after = repo.findAssignment(db, id)!;
      return { result: after, audit: { action: `role_assignment.${action}`, entity: "role_assignment", entityId: id, before, after } };
    });
  }

  return {
    listMembers: (p: Page) => repo.listMembers(d.db, p),

    createMember(input: { displayName: string; contactNote: string | null }, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const id = d.ids.next();
        repo.insertMember(db, { id, displayName: input.displayName, contactNote: input.contactNote, now: now() });
        const after = repo.findMember(db, id)!;
        return { result: after, audit: { action: "member.create", entity: "member", entityId: id, after } };
      });
    },

    /** Members are deactivated (`active: false`), never deleted. */
    updateMember(id: string, patch: { displayName?: string; contactNote?: string | null; active?: boolean }, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const before = getMember(id);
        if (patch.active === false && before.system_role === "owner") {
          throw new DomainError("CONFLICT", "The owner cannot be deactivated.");
        }
        const active = patch.active === undefined ? before.active : patch.active ? 1 : 0;
        repo.updateMember(db, {
          id, active, now: now(),
          displayName: patch.displayName ?? before.display_name,
          contactNote: patch.contactNote === undefined ? before.contact_note : patch.contactNote,
        });
        if (active === 0) repo.revokeMemberSessions(db, id, now());
        const after = repo.findMember(db, id)!;
        const action = before.active === 1 && active === 0 ? "member.deactivate" : before.active === 0 && active === 1 ? "member.reactivate" : "member.update";
        return { result: after, audit: { action, entity: "member", entityId: id, before, after } };
      });
    },

    /** Sets login credentials. The hash is computed before the (synchronous) transaction and never audited. */
    async setCredentials(id: string, input: { username: string; systemRole: SystemRole; password: string }, ctx: AuditContext) {
      const username = normalizeUsername(input.username);
      if (!USERNAME_RE.test(username)) throw new DomainError("VALIDATION_ERROR", "Username must be 3-64 characters: a-z, 0-9, . _ -");
      const policy = passwordPolicyError(input.password);
      if (policy) throw new DomainError("VALIDATION_ERROR", policy);
      const passwordHash = await hashPassword(input.password);
      return withTransaction(d, ctx, (db) => {
        const before = getMember(id);
        if ((before.system_role === "owner") !== (input.systemRole === "owner")) {
          throw new DomainError("CONFLICT", "There is exactly one owner; the owner role cannot be moved here.");
        }
        if (repo.usernameTakenByOther(db, username, id)) throw new DomainError("CONFLICT", "Username is already taken.");
        repo.setCredentials(db, { id, username, systemRole: input.systemRole, passwordHash, now: now() });
        repo.revokeMemberSessions(db, id, now());
        const after = repo.findMember(db, id)!;
        return { result: after, audit: { action: "member.set_credentials", entity: "member", entityId: id, before, after } };
      });
    },

    listProjectRoles: () => repo.listProjectRoles(d.db),

    createProjectRole(input: { code: string; name: string; description: string }, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        if (repo.projectRoleCodeExists(db, input.code)) throw new DomainError("CONFLICT", "A project role with this code already exists.");
        const after = { id: d.ids.next(), ...input };
        repo.insertProjectRole(db, after);
        return { result: after, audit: { action: "project_role.create", entity: "project_role", entityId: after.id, after } };
      });
    },

    listAssignments: (f: { memberId?: string; status?: string } & Page) => repo.listAssignments(d.db, f),

    /** New assignments always start `proposed`; the system never confirms. */
    proposeAssignment(input: { memberId: string; projectRoleId: string; note: string | null }, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const member = getMember(input.memberId);
        if (!member.active) throw new DomainError("CONFLICT", "The member is inactive.");
        if (!repo.findProjectRole(db, input.projectRoleId)) throw notFound("Project role");
        if (repo.activeAssignmentExists(db, input.memberId, input.projectRoleId)) {
          throw new DomainError("CONFLICT", "This member already has a proposed or confirmed assignment for this role.");
        }
        const id = d.ids.next();
        repo.insertAssignment(db, {
          id, member_id: input.memberId, project_role_id: input.projectRoleId, status: "proposed", note: input.note,
          proposed_by: ctx.actorMemberId!, proposed_at: now(), decided_by: null, decided_at: null,
        });
        const after = repo.findAssignment(db, id)!;
        return { result: after, audit: { action: "role_assignment.propose", entity: "role_assignment", entityId: id, after } };
      });
    },

    confirmAssignment: (id: string, ctx: AuditContext) => decide(id, "confirm", ctx),
    declineAssignment: (id: string, ctx: AuditContext) => decide(id, "decline", ctx),
    endAssignment: (id: string, ctx: AuditContext) => decide(id, "end", ctx),

    /** Members with current roles (proposed ones flagged), open tasks, and open tasks without a confirmed assignee. */
    responsibility() {
      const roles = repo.listCurrentAssignments(d.db);
      const tasks = repo.listOpenTasks(d.db).map((t) => ({
        id: t.id, code: t.code, title: t.title, status: t.status, due_date: t.due_date,
        assignee_member_id: t.assignee_member_id, has_confirmed_assignee: t.assignee_confirmed === 1,
      }));
      // shortcut: first 1000 members, the team is a handful of people; paginate if that changes.
      const members = repo.listMembers(d.db, { limit: 1000, offset: 0 }).items.map((m) => ({
        id: m.id, display_name: m.display_name, active: m.active === 1,
        roles: roles
          .filter((r) => r.member_id === m.id)
          .map((r) => ({ assignment_id: r.id, role_code: r.role_code, role_name: r.role_name, status: r.status, proposed: r.status === "proposed" })),
        open_tasks: tasks.filter((t) => t.assignee_member_id === m.id),
      }));
      return { members, open_tasks: tasks, unowned_tasks: tasks.filter((t) => !t.has_confirmed_assignee) };
    },
  };
}
export type TeamService = ReturnType<typeof createTeamService>;
