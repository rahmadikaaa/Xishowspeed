import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().workflowHandlers.list(req);
export const POST = (req: Request) => getRuntime().workflowHandlers.save(req);

