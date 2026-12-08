import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const GET = async (req: Request, c: Ctx) => getRuntime().creativeHandlers.list(req, (await c.params).id);
export const POST = async (req: Request, c: Ctx) => getRuntime().creativeHandlers.create(req, (await c.params).id);
