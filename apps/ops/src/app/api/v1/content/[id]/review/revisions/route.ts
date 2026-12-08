import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const POST = async (req: Request, c: Ctx) => getRuntime().reviewHandlers.requestRevision(req, (await c.params).id);
