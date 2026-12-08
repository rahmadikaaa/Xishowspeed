import { DomainError } from "@/domain/errors";
import { validateWorkflow, type WorkflowNode } from "@/domain/workflow";
import { findContent } from "@/infra/db/repositories/content";
import { insertTask, replaceDependencies, type TaskFields } from "@/infra/db/repositories/task";
import * as repo from "@/infra/db/repositories/workflow";
import { withTransaction, type AuditContext, type TxDeps } from "@/infra/db/transaction";
const keyOf = (workflowId: string, nodeKey: string) => `wf:${workflowId}:${nodeKey}`;
const blank: TaskFields = { title: "", description: "", assignee_member_id: null, priority: "medium", start_date: null, due_date: null, is_milestone: 0 };
export function createWorkflowService(d: TxDeps) {
  const now = () => d.clock.now().toISOString();
  const need = (db: TxDeps["db"], id: string) => {
    const row = repo.findWorkflow(db, id);
    if (!row) throw new DomainError("NOT_FOUND", "Workflow not found.");
    return row;
  };
  const view = (db: TxDeps["db"], row: repo.WorkflowRow) => {
    const nodes = JSON.parse(row.definition) as WorkflowNode[];
    // The preview: what generating would do. A node whose task exists is never touched again.
    const plan = nodes.map((n) => {
      const t = repo.taskByKey(db, row.content_id, keyOf(row.id, n.key));
      return { key: n.key, title: n.title, action: t ? ("exists" as const) : ("create" as const), task_code: t?.code ?? null };
    });
    return { id: row.id, content_id: row.content_id, name: row.name, nodes, plan, updated_at: row.updated_at };
  };
  return {
    list: (contentId: string) => repo.listWorkflows(d.db, contentId).map((r) => ({ id: r.id, name: r.name, updated_at: r.updated_at })),
    get: (id: string) => view(d.db, need(d.db, id)),
    /** Create or replace the definition with this name. Only the definition changes; generated tasks are untouched. */
    save(contentId: string, name: string, nodes: WorkflowNode[], ctx: AuditContext) {
      const errors = validateWorkflow(nodes);
      if (errors.length) throw new DomainError("VALIDATION_ERROR", errors.join(" "), errors);
      return withTransaction(d, ctx, (db) => {
        if (!findContent(db, contentId)) throw new DomainError("NOT_FOUND", "Content item not found.");
        const existing = repo.findWorkflowByName(db, contentId, name);
        const id = existing?.id ?? d.ids.next();
        const json = JSON.stringify(nodes);
        if (existing) repo.updateWorkflow(db, id, json, now());
        else repo.insertWorkflow(db, id, contentId, name, json, ctx.actorMemberId, now());
        const after = view(db, need(db, id));
        return { result: after, audit: { action: "workflow.save", entity: "workflow", entityId: id, before: existing && JSON.parse(existing.definition), after: nodes } };
      });
    },
    /** Creates tasks only for nodes without one. Existing tasks keep their data, status and dependencies. */
    generate(id: string, confirmed: boolean, ctx: AuditContext) {
      if (!confirmed) throw new DomainError("VALIDATION_ERROR", "Confirmation is required before generating tasks.");
      return withTransaction(d, ctx, (db) => {
        const row = need(db, id);
        const nodes = JSON.parse(row.definition) as WorkflowNode[];
        const errors = validateWorkflow(nodes);
        if (errors.length) throw new DomainError("VALIDATION_ERROR", errors.join(" "), errors);
        const ids = new Map<string, string>();
        const created: WorkflowNode[] = [];
        for (const n of nodes) {
          const have = repo.taskByKey(db, row.content_id, keyOf(id, n.key));
          if (have) { ids.set(n.key, have.id); continue; }
          const taskId = d.ids.next();
          ids.set(n.key, taskId);
          created.push(n);
          const title = n.type === "approval" ? `Persetujuan: ${n.title}` : n.title;
          insertTask(db, taskId, row.content_id, { ...blank, title, priority: n.type === "approval" ? "high" : "medium", is_milestone: n.type === "milestone" ? 1 : 0 },
            ctx.actorMemberId, now(), keyOf(id, n.key));
        }
        // Edges only for new tasks: a new task cannot be depended on by old ones, so no loop can form.
        for (const n of created) replaceDependencies(db, ids.get(n.key)!, n.after.map((k) => ids.get(k)!));
        const result = { created: created.length, existing: nodes.length - created.length };
        return { result, audit: { action: "workflow.generate", entity: "workflow", entityId: id, after: result } };
      });
    },
  };
}
export type WorkflowService = ReturnType<typeof createWorkflowService>;
