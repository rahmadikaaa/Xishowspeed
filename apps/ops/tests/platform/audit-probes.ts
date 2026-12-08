import type { TxDeps } from "@/infra/db/transaction";
import { createAssetService } from "@/services/asset";
import { createCreativeService } from "@/services/creative";
import { createReviewService } from "@/services/review";
import { createTaskService } from "@/services/task";
import { createWorkflowService } from "@/services/workflow";
import { createContentService } from "@/services/content";
import { createTeamService } from "@/services/team";
import { createWorkspaceService } from "@/services/workspace";

/**
 * Mutating routes that write no audit row, with the reason. Keep this list short.
 * - login: no actor exists yet, and a failed login must leave no row. Attempts are logged, not audited.
 * - logout: revokes a session, which is credential state, not project data.
 */
export const AUDIT_EXEMPT: Record<string, string> = {
  "POST /auth/login": "no actor before login; attempts go to the structured log",
  "POST /auth/logout": "session revocation is not project data",
};

/**
 * Each task that adds a mutating route (any method but GET in ROUTE_PERMISSIONS) adds one probe here.
 * A probe performs one successful call of that route's service operation against a migrated test db.
 * tests/platform/audit-routes.test.ts requires exactly one new audit_log row per probe.
 * Keys are "METHOD /path" exactly as in ROUTE_PERMISSIONS.
 */
export type AuditProbe = (d: TxDeps) => unknown;
// Team probes: seed state with raw SQL (no audit), then run the one operation under test.
const OWNER = { actorMemberId: "owner-1", correlationId: "probe" };
function teamFixture(d: TxDeps, assignmentStatus?: "proposed" | "confirmed") {
  const run = (sql: string, ...a: unknown[]) => d.db.prepare(sql).run(...a);
  run(`INSERT INTO member (id, display_name, active, created_at, updated_at) VALUES ('owner-1', 'Owner', 1, 'x', 'x')`);
  run(`INSERT INTO member (id, display_name, active, created_at, updated_at) VALUES ('m-1', 'Member', 1, 'x', 'x')`);
  run(`INSERT INTO project_role (id, code, name, description) VALUES ('r-1', 'editor', 'Editor', 'Edits')`);
  if (assignmentStatus) {
    run(
      `INSERT INTO role_assignment (id, member_id, project_role_id, status, proposed_by, proposed_at, decided_by, decided_at)
       VALUES ('a-1', 'm-1', 'r-1', ?, 'owner-1', 'x', ?, ?)`,
      assignmentStatus, assignmentStatus === "proposed" ? null : "owner-1", assignmentStatus === "proposed" ? null : "x",
    );
  }
  return createTeamService(d);
}
export const AUDIT_PROBES: Record<string, AuditProbe> = {
  "POST /members": (d) => teamFixture(d).createMember({ displayName: "New", contactNote: null }, OWNER),
  "PATCH /members/{id}": (d) => teamFixture(d).updateMember("m-1", { active: false }, OWNER),
  "PUT /members/{id}/credentials": (d) =>
    teamFixture(d).setCredentials("m-1", { username: "member1", systemRole: "viewer", password: "twelve chars ok" }, OWNER),
  "POST /project-roles": (d) => teamFixture(d).createProjectRole({ code: "analytics", name: "Analytics", description: "Numbers" }, OWNER),
  "POST /role-assignments": (d) => teamFixture(d).proposeAssignment({ memberId: "m-1", projectRoleId: "r-1", note: null }, OWNER),
  "POST /role-assignments/{id}/confirm": (d) => teamFixture(d, "proposed").confirmAssignment("a-1", OWNER),
  "POST /role-assignments/{id}/decline": (d) => teamFixture(d, "proposed").declineAssignment("a-1", OWNER),
  "POST /role-assignments/{id}/end": (d) => teamFixture(d, "confirmed").endAssignment("a-1", OWNER),
};

const contentFixture = (d: TxDeps) => {
  d.db.prepare(`INSERT INTO member (id, display_name, active, created_at, updated_at) VALUES ('owner-1', 'Owner', 1, 'x', 'x')`).run();
  return createContentService(d);
};
Object.assign(AUDIT_PROBES, {
  "POST /content": (d: TxDeps) => contentFixture(d).create({ title: "T", content_type: "short" }, OWNER),
  "PATCH /content/{id}": (d: TxDeps) => contentFixture(d).update("content-ci-0001", { title: "New" }, 1, OWNER),
  "POST /content/{id}/transition": (d: TxDeps) => contentFixture(d).transition("content-ci-0001", "review", 1, OWNER),
});

Object.assign(AUDIT_PROBES, {
  "PATCH /project": (d: TxDeps) => {
    d.db.prepare(`INSERT INTO member (id, display_name, active, created_at, updated_at) VALUES ('owner-1', 'Owner', 1, 'x', 'x')`).run();
    d.db.prepare(
      `INSERT INTO project (id, name, identity_line, background, objective_a, objective_b, success_definition, updated_at)
       VALUES (1, 'P', 'i', 'b', 'a', 'b', 's', 'x')`,
    ).run();
    return createWorkspaceService(d).updateProject({ name: "New" }, OWNER);
  },
});

// T-08 to T-11: each probe seeds with raw SQL (no audit), then runs the one operation under test.
const OWNER_ROW = `INSERT INTO member (id, display_name, active, created_at, updated_at) VALUES ('owner-1', 'Owner', 1, 'x', 'x')`;
const creativeSql = `INSERT INTO creative_item (id, content_id, kind, title, status, created_at, updated_at) VALUES ('cr-1', 'content-ci-0001', 'script', 'S', 'draft', 'x', 'x')`;
const taskSql = `INSERT INTO task (id, code, content_id, title, created_at, updated_at) VALUES ('t-1', 'TK-0001', 'content-ci-0001', 'T', 'x', 'x')`;
const assetSql = `INSERT INTO asset (id, code, content_id, name, asset_type, location, created_at, updated_at) VALUES ('a-1', 'AS-0001', 'content-ci-0001', 'A', 'image', '/x.png', 'x', 'x')`;
const reviewSql = `UPDATE content_item SET status = 'review' WHERE id = 'content-ci-0001'`;
const withRows = (d: TxDeps, ...sql: string[]) => { for (const s of [OWNER_ROW, ...sql]) d.db.prepare(s).run(); return d; };
Object.assign(AUDIT_PROBES, {
  "POST /content/{id}/creative": (d: TxDeps) => createCreativeService(withRows(d)).create("content-ci-0001", { kind: "script", title: "S" }, OWNER),
  "PATCH /creative/{id}": (d: TxDeps) => createCreativeService(withRows(d, creativeSql)).update("cr-1", { body: "x" }, 1, OWNER),
  "POST /creative/{id}/approve": (d: TxDeps) => createCreativeService(withRows(d, creativeSql)).approve("cr-1", OWNER),
  "POST /tasks": (d: TxDeps) => createTaskService(withRows(d)).create("content-ci-0001", { title: "T" }, OWNER),
  "PATCH /tasks/{id}": (d: TxDeps) => createTaskService(withRows(d, taskSql)).update("t-1", { title: "U" }, 1, OWNER),
  "POST /tasks/{id}/status": (d: TxDeps) => createTaskService(withRows(d, taskSql)).setStatus("t-1", "done", null, 1, OWNER),
  "POST /tasks/debut-checklist": (d: TxDeps) => createTaskService(withRows(d)).generateDebutChecklist("content-ci-0001", OWNER),
  "POST /assets": (d: TxDeps) => createAssetService(withRows(d)).create("content-ci-0001", { name: "A", asset_type: "image", location: "/x.png" }, OWNER),
  "PATCH /assets/{id}": (d: TxDeps) => createAssetService(withRows(d, assetSql)).update("a-1", { name: "B" }, 1, OWNER),
  "POST /content/{id}/review/notes": (d: TxDeps) => createReviewService(withRows(d, reviewSql)).addNote("content-ci-0001", "ok", OWNER),
  "POST /content/{id}/review/revisions": (d: TxDeps) => createReviewService(withRows(d, reviewSql)).requestRevision("content-ci-0001", "fix", OWNER),
  "POST /content/{id}/review/revisions/complete": (d: TxDeps) => {
    withRows(d, reviewSql, `INSERT INTO review_event (id, content_id, kind, at) VALUES ('rq-1', 'content-ci-0001', 'revision_requested', 'x')`);
    return createReviewService(d).completeRevision("content-ci-0001", "rq-1", null, OWNER);
  },
});

const wfNodes = [{ key: "a", type: "task" as const, title: "A", after: [], x: 0, y: 0 }];
Object.assign(AUDIT_PROBES, {
  "POST /workflows": (d: TxDeps) => createWorkflowService(withRows(d)).save("content-ci-0001", "W", wfNodes, OWNER),
  "POST /workflows/{id}/generate": (d: TxDeps) => {
    withRows(d, `INSERT INTO workflow (id, content_id, name, definition, created_at, updated_at) VALUES ('w-1', 'content-ci-0001', 'W', '${JSON.stringify(wfNodes)}', 'x', 'x')`);
    return createWorkflowService(d).generate("w-1", true, OWNER);
  },
});
