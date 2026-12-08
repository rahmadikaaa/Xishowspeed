import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const GET = async (req: Request, c: Ctx) => getRuntime().taskHandlers.get(req, (await c.params).id);
export const PATCH = async (req: Request, c: Ctx) => getRuntime().taskHandlers.update(req, (await c.params).id);
