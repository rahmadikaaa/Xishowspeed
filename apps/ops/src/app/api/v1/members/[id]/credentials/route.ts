import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const PUT = async (req: Request, c: Ctx) => getRuntime().teamHandlers.setCredentials(req, (await c.params).id);
