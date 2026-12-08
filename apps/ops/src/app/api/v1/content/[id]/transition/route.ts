import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const POST = async (req: Request, c: Ctx) => getRuntime().contentHandlers.transition(req, (await c.params).id);
