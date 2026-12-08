import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const GET = async (req: Request, c: Ctx) => getRuntime().reviewHandlers.get(req, (await c.params).id);
