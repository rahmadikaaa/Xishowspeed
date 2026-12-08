import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().workspaceHandlers.getProject(req);
export const PATCH = (req: Request) => getRuntime().workspaceHandlers.updateProject(req);
