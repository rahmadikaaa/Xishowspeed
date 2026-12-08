import { LoginLimiter } from "@/infra/auth/ratelimit";
import { systemClock } from "@/infra/clock";
import { loadConfig } from "@/infra/config";
import { openDb } from "@/infra/db/connection";
import { createAuthHandlers } from "@/infra/http/auth-handlers";
import { createGuard } from "@/infra/http/guard";
import { uuidGenerator } from "@/infra/ids";
import { createLogger } from "@/infra/logger";
import { createAssetHandlers } from "@/infra/http/asset-handlers";
import { createCreativeHandlers } from "@/infra/http/creative-handlers";
import { createReviewHandlers } from "@/infra/http/review-handlers";
import { createWorkflowHandlers } from "@/infra/http/workflow-handlers";
import { createTaskHandlers } from "@/infra/http/task-handlers";
import { createContentHandlers } from "@/infra/http/content-handlers";
import { createTeamHandlers } from "@/infra/http/team-handlers";
import { createWorkspaceHandlers } from "@/infra/http/workspace-handlers";
import { createAuthService } from "@/services/auth";
import { createAssetService } from "@/services/asset";
import { createCreativeService } from "@/services/creative";
import { createReviewService } from "@/services/review";
import { createWorkflowService } from "@/services/workflow";
import { createTaskService } from "@/services/task";
import { createContentService } from "@/services/content";
import { createTeamService } from "@/services/team";
import { createWorkspaceService } from "@/services/workspace";

function build() {
  const config = loadConfig();
  const logger = createLogger({ level: config.LOG_LEVEL });
  const db = openDb(config.OPS_DB_PATH);
  const auth = createAuthService({
    db, clock: systemClock, ids: uuidGenerator, logger, limiter: new LoginLimiter(systemClock),
  });
  const guard = createGuard(auth);
  const team = createTeamService({ db, clock: systemClock, ids: uuidGenerator });
  const workspace = createWorkspaceService({ db, clock: systemClock, ids: uuidGenerator });
  const content = createContentService({ db, clock: systemClock, ids: uuidGenerator });
  const deps = { db, clock: systemClock, ids: uuidGenerator };
  const creative = createCreativeService(deps);
  const task = createTaskService(deps);
  const workflow = createWorkflowService(deps);
  const asset = createAssetService(deps);
  const review = createReviewService(deps);
  const h = { guard, logger, ids: uuidGenerator };
  return {
    // Services for server-rendered pages (reads only, D-06). Writes go through the API.
    services: { auth, team, workspace, content, creative, task, workflow, asset, review },
    guard,
    creativeHandlers: createCreativeHandlers({ creative, ...h }),
    taskHandlers: createTaskHandlers({ task, ...h }),
    workflowHandlers: createWorkflowHandlers({ workflow, ...h }),
    assetHandlers: createAssetHandlers({ asset, ...h }),
    reviewHandlers: createReviewHandlers({ review, ...h }),
    contentHandlers: createContentHandlers({ content, guard, logger, ids: uuidGenerator }),
    authHandlers: createAuthHandlers({ auth, guard, logger, ids: uuidGenerator }),
    teamHandlers: createTeamHandlers({ team, guard, logger, ids: uuidGenerator }),
    workspaceHandlers: createWorkspaceHandlers({ workspace, guard, logger, ids: uuidGenerator }),
  };
}

// Composition root for route handlers: one lazily built instance per server process.
let runtime: ReturnType<typeof build> | undefined;
export function getRuntime(): ReturnType<typeof build> {
  return (runtime ??= build());
}

