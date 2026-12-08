import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().taskHandlers.list(req);
export const POST = (req: Request) => getRuntime().taskHandlers.create(req);
