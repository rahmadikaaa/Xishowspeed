import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().contentHandlers.list(req);
export const POST = (req: Request) => getRuntime().contentHandlers.create(req);
