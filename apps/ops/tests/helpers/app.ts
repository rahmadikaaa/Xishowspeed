import { beforeAll, beforeEach } from "vitest";
import { hashPassword } from "@/infra/auth/password";
import { LoginLimiter } from "@/infra/auth/ratelimit";
import type { Db } from "@/infra/db/connection";
import { createAssetHandlers } from "@/infra/http/asset-handlers";
import { createAuthHandlers } from "@/infra/http/auth-handlers";
import { createContentHandlers } from "@/infra/http/content-handlers";
import { createCreativeHandlers } from "@/infra/http/creative-handlers";
import { createGuard } from "@/infra/http/guard";
import { createReviewHandlers } from "@/infra/http/review-handlers";
import { createTaskHandlers } from "@/infra/http/task-handlers";
import { createWorkflowHandlers } from "@/infra/http/workflow-handlers";
import { createLogger } from "@/infra/logger";
import { createAssetService } from "@/services/asset";
import { createAuthService } from "@/services/auth";
import { createContentService } from "@/services/content";
import { createCreativeService } from "@/services/creative";
import { createReviewService } from "@/services/review";
import { createTaskService } from "@/services/task";
import { createWorkflowService } from "@/services/workflow";
import { createTestDb } from "./db";

const PASSWORD = "correct horse battery";
const HOST = "http://127.0.0.1:3100";
export const CI1 = "content-ci-0001";

/** Handlers for T-08 to T-11 over a fresh migrated db with three logged-in users: dika (owner), sam (contributor), vie (viewer). */
export function setupApp() {
  const app = {} as {
    db: Db;
    content: ReturnType<typeof createContentHandlers>;
    creative: ReturnType<typeof createCreativeHandlers>;
    task: ReturnType<typeof createTaskHandlers>;
    workflow: ReturnType<typeof createWorkflowHandlers>;
    asset: ReturnType<typeof createAssetHandlers>;
    review: ReturnType<typeof createReviewHandlers>;
    req: (method: string, p: string, body?: unknown, as?: string) => Request;
  };
  let hash: string;
  beforeAll(async () => { hash = await hashPassword(PASSWORD); });
  beforeEach(async () => {
    const db = createTestDb();
    let seq = 0;
    const clock = { now: () => new Date("2030-01-01T00:00:00Z") };
    const ids = { next: () => `id-${++seq}` };
    const logger = createLogger({ level: "error", write: () => {} });
    const auth = createAuthService({ db, clock, ids, logger, limiter: new LoginLimiter(clock) });
    const guard = createGuard(auth);
    const d = { db, clock, ids };
    const h = { guard, logger, ids };
    Object.assign(app, {
      db,
      content: createContentHandlers({ content: createContentService(d), ...h }),
      creative: createCreativeHandlers({ creative: createCreativeService(d), ...h }),
      task: createTaskHandlers({ task: createTaskService(d), ...h }),
      workflow: createWorkflowHandlers({ workflow: createWorkflowService(d), ...h }),
      asset: createAssetHandlers({ asset: createAssetService(d), ...h }),
      review: createReviewHandlers({ review: createReviewService(d), ...h }),
    });
    const cookies: Record<string, string> = {};
    app.req = (method, p, body, as) => {
      const headers: Record<string, string> = { "content-type": "application/json", host: "127.0.0.1:3100", origin: HOST };
      if (as) headers.cookie = cookies[as]!;
      return new Request(`${HOST}/api/v1${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    };
    const login = createAuthHandlers({ auth, guard, logger, ids });
    for (const [u, role] of [["dika", "owner"], ["sam", "contributor"], ["vie", "viewer"]] as const) {
      db.prepare(
        "INSERT INTO member (id, display_name, username, password_hash, system_role, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 'x', 'x')",
      ).run(`m-${u}`, u, u, hash, role);
      const res = await login.login(app.req("POST", "/auth/login", { username: u, password: PASSWORD }));
      cookies[u] = res.headers.get("set-cookie")!.split(";")[0]!;
    }
  });
  return app;
}
