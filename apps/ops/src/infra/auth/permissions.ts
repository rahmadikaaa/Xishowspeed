// Permission policy: design.md section 9. Single source of truth for role -> permission.
export type SystemRole = "owner" | "contributor" | "viewer";

const OWNER_ONLY = [
  "audit.read", "export", "member.write", "project.write", "guardrail.write", "target.write",
  "template.import", "baseline.set",
  "canon.write", "canon.decide", "decision.decide", "claim.verify", "role.decide", "content.approve",
  "content.check", "permission.decide", "reply.approve", "report.finalize", "publication.correct",
] as const;

const CONTRIBUTOR = [
  "canon.request", "decision.propose", "role.propose", "claim.write",
  "content.write", "task.write", "asset.write", "publication.write", "account.write",
  "community.write", "metrics.write", "report.write",
] as const;

const VIEWER = ["read"] as const;

export type Permission = (typeof OWNER_ONLY)[number] | (typeof CONTRIBUTOR)[number] | (typeof VIEWER)[number];

const BY_ROLE: Record<SystemRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([...VIEWER, ...CONTRIBUTOR, ...OWNER_ONLY]),
  contributor: new Set<Permission>([...VIEWER, ...CONTRIBUTOR]),
  viewer: new Set<Permission>(VIEWER),
};

export function can(role: SystemRole, permission: Permission): boolean {
  return BY_ROLE[role].has(permission);
}

export function permissionsFor(role: SystemRole): Permission[] {
  return [...BY_ROLE[role]];
}

/** `public`: no session. `authenticated`: any signed-in role. Otherwise a permission code. */
export type RouteAccess = Permission | "public" | "authenticated";

/**
 * Every route handler (method + path under /api/v1, params as `{id}`) must have an entry.
 * tests/auth/route-coverage.test.ts fails when one is missing.
 */
export const ROUTE_PERMISSIONS: Record<string, RouteAccess> = {
  "GET /health": "public",
  "POST /auth/login": "public",
  "POST /auth/logout": "authenticated",
  "GET /auth/me": "authenticated",
  "GET /members": "read",
  "POST /members": "member.write",
  "PATCH /members/{id}": "member.write",
  "PUT /members/{id}/credentials": "member.write",
  "GET /project-roles": "read",
  "POST /project-roles": "member.write",
  "GET /role-assignments": "read",
  "POST /role-assignments": "role.propose",
  "POST /role-assignments/{id}/confirm": "role.decide",
  "POST /role-assignments/{id}/decline": "role.decide",
  "POST /role-assignments/{id}/end": "role.decide",
  "GET /responsibility": "read",
  "GET /project": "read",
  "PATCH /project": "project.write",
  "GET /project/overview": "read",
  "GET /canon": "read",
  "GET /canon/{id}": "read",
  "GET /guardrails": "read",
  "GET /content": "read",
  "POST /content": "content.write",
  "GET /content/{id}": "read",
  "PATCH /content/{id}": "content.write",
  "POST /content/{id}/transition": "content.write", // moving to `approved` also needs content.approve
  "GET /content/{id}/creative": "read",
  "POST /content/{id}/creative": "content.write",
  "GET /creative/{id}": "read",
  "PATCH /creative/{id}": "content.write",
  "POST /creative/{id}/approve": "content.approve",
  "GET /tasks": "read",
  "POST /tasks": "task.write",
  "GET /tasks/{id}": "read",
  "PATCH /tasks/{id}": "task.write",
  "POST /tasks/{id}/status": "task.write",
  "POST /tasks/debut-checklist": "task.write",
  "GET /workflows": "read",
  "POST /workflows": "task.write",
  "GET /workflows/{id}": "read",
  "POST /workflows/{id}/generate": "task.write",
  "GET /assets": "read",
  "POST /assets": "asset.write",
  "GET /assets/{id}": "read",
  "PATCH /assets/{id}": "asset.write",
  "GET /content/{id}/review": "read",
  "POST /content/{id}/review/notes": "content.write",
  "POST /content/{id}/review/revisions": "content.write",
  "POST /content/{id}/review/revisions/complete": "content.write",
};

