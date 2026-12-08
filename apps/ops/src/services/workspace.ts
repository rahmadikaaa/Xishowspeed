import { DomainError } from "@/domain/errors";
import * as repo from "@/infra/db/repositories/workspace";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";

type Page = { limit: number; offset: number };

export type ProjectPatch = Partial<Pick<repo.ProjectRow, "name" | "identity_line" | "background" | "objective_a" | "objective_b" | "success_definition" | "status">>;

/** Project information is editable; canon and guardrails are read-only here (T-06). */
export function createWorkspaceService(d: TxDeps) {
  const need = <T>(row: T | undefined, what: string): T => {
    if (!row) throw new DomainError("NOT_FOUND", `${what} not found.`);
    return row;
  };

  return {
    getProject: () => need(repo.getProject(d.db), "Project"),

    updateProject(patch: ProjectPatch, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const before = need(repo.getProject(db), "Project");
        repo.updateProject(db, { ...before, ...patch, updated_at: d.clock.now().toISOString() });
        const after = repo.getProject(db)!;
        return { result: after, audit: { action: "project.update", entity: "project", entityId: "1", before, after } };
      });
    },

    overview() {
      return { project: need(repo.getProject(d.db), "Project"), owner: repo.findOwner(d.db) ?? null, ...repo.countWorkspace(d.db) };
    },

    listCanon: (f: { category?: string; scene_no?: number; status?: string } & Page) => repo.listCanon(d.db, f),
    getCanon: (id: string) => need(repo.findCanon(d.db, id), "Canon item"),
    listGuardrails: (f: { area?: string } & Page) => repo.listGuardrails(d.db, f),
  };
}
export type WorkspaceService = ReturnType<typeof createWorkspaceService>;
