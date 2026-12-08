import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().assetHandlers.list(req);
export const POST = (req: Request) => getRuntime().assetHandlers.create(req);
