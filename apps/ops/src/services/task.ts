import { DomainError, assertRowVersion } from "@/domain/errors";
import { DEBUT_CHECKLIST, applyStatus, createsCycle, durationDays, type TaskStatus } from "@/domain/task";
import { findContent } from "@/infra/db/repositories/content";
import * as repo from "@/infra/db/repositories/task";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";
export type TaskInput = Partial<Omit<repo.TaskFields, "is_milestone"> & { is_milestone: boolean; depends_on: string[] }>;
/** Task view: the row, its dependencies, and the duration the Gantt view needs. */
const view = (t: repo.TaskRow, deps: Map<string, string[]>) => ({
  ...t,
  is_milestone: t.is_milestone === 1,
  depends_on: deps.get(t.id) ?? [],
  duration_days: durationDays(t.start_date, t.due_date),
});
export type TaskView = ReturnType<typeof view>;
export function createTaskService(d: TxDeps) {
  const now = () => d.clock.now().toISOString();
  const need = (db: TxDeps["db"], id: string) => {
    const row = repo.findTask(db, id);
    if (!row) throw new DomainError("NOT_FOUND", "Task not found.");
    return row;
  };
  const one = (db: TxDeps["db"], id: string) => {
    const t = need(db, id);
    return view(t, repo.dependencyMap(db, t.content_id));
  };
  const checkFields = (db: TxDeps["db"], f: repo.TaskFields) => {
    if (f.start_date && f.due_date && f.start_date > f.due_date) throw new DomainError("VALIDATION_ERROR", "Start date is after the due date.");
    if (f.assignee_member_id && !repo.hasConfirmedRole(db, f.assignee_member_id)) {
      throw new DomainError("ROLE_NOT_CONFIRMED", "Only members with a confirmed project role can be assigned.");
    }
  };
  const setDeps = (db: TxDeps["db"], taskId: string, contentId: string, deps: string[]) => {
    for (const dep of deps) {
      if (repo.findTask(db, dep)?.content_id !== contentId) throw new DomainError("VALIDATION_ERROR", "Dependencies must be tasks of the same content item.");
    }
    if (createsCycle(repo.dependencyMap(db, contentId), taskId, deps)) throw new DomainError("VALIDATION_ERROR", "Dependencies cannot form a loop.");
    repo.replaceDependencies(db, taskId, deps);
  };
  const split = (f: TaskInput) => {
    const { depends_on, is_milestone, ...rest } = f;
    return { depends_on, rest: { ...rest, ...(is_milestone === undefined ? {} : { is_milestone: is_milestone ? 1 : 0 }) } };
  };
  return {
    list(f: { content_id?: string; status?: string; assignee_member_id?: string; limit: number; offset: number }) {
      const r = repo.listTasks(d.db, f);
      const maps = new Map<string, Map<string, string[]>>();
      for (const t of r.items) if (!maps.has(t.content_id)) maps.set(t.content_id, repo.dependencyMap(d.db, t.content_id));
      return { items: r.items.map((t) => view(t, maps.get(t.content_id)!)), total: r.total };
    },
    get: (id: string) => one(d.db, id),
    create(contentId: string, input: TaskInput & Pick<repo.TaskFields, "title">, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        if (!findContent(db, contentId)) throw new DomainError("NOT_FOUND", "Content item not found.");
        const { depends_on, rest } = split(input);
        const f: repo.TaskFields = { description: "", assignee_member_id: null, priority: "medium", start_date: null, due_date: null, is_milestone: 0, ...rest } as repo.TaskFields;
        checkFields(db, f);
        const id = d.ids.next();
        repo.insertTask(db, id, contentId, f, ctx.actorMemberId, now());
        if (depends_on?.length) setDeps(db, id, contentId, depends_on);
        const after = one(db, id);
        return { result: after, audit: { action: "task.create", entity: "task", entityId: id, after } };
      });
    },
    update(id: string, patch: TaskInput, expectedVersion: number, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const row = need(db, id);
        const before = one(db, id);
        assertRowVersion(row.row_version, expectedVersion);
        const { depends_on, rest } = split(patch);
        const f: repo.TaskFields = { ...row, ...rest } as repo.TaskFields;
        checkFields(db, f);
        repo.updateTask(db, id, f, now());
        if (depends_on) setDeps(db, id, row.content_id, depends_on);
        const after = one(db, id);
        return { result: after, audit: { action: "task.update", entity: "task", entityId: id, before, after } };
      });
    },
    setStatus(id: string, to: TaskStatus, blockedReason: string | null | undefined, expectedVersion: number, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const row = need(db, id);
        const before = one(db, id);
        assertRowVersion(row.row_version, expectedVersion);
        repo.setTaskStatus(db, id, applyStatus(to, blockedReason, now()), now());
        const after = one(db, id);
        return { result: after, audit: { action: "task.status", entity: "task", entityId: id, before, after } };
      });
    },
    /** Idempotent: tasks already created from the template (matched by key) are skipped. */
    generateDebutChecklist(contentId: string, ctx: AuditContext) {
      return withTransaction(d, ctx, (db) => {
        const content = findContent(db, contentId);
        if (!content) throw new DomainError("NOT_FOUND", "Content item not found.");
        if (content.content_type !== "debut_video") throw new DomainError("VALIDATION_ERROR", "The debut checklist is for the debut video only.");
        const have = repo.templateKeys(db, contentId);
        const blank: repo.TaskFields = { title: "", description: "", assignee_member_id: null, priority: "medium", start_date: null, due_date: null, is_milestone: 0 };
        const created = DEBUT_CHECKLIST.filter((i) => !have.has(i.key));
        for (const i of created) repo.insertTask(db, d.ids.next(), contentId, { ...blank, title: i.title }, ctx.actorMemberId, now(), i.key);
        const result = { created: created.length, existing: have.size, tasks: repo.listTasks(db, { content_id: contentId, limit: 200, offset: 0 }).items.map((t) => t.code) };
        return { result, audit: { action: "task.generate_checklist", entity: "content_item", entityId: contentId, after: result } };
      });
    },
  };
}
export type TaskService = ReturnType<typeof createTaskService>;