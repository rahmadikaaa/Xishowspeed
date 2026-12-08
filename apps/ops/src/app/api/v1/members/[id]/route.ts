import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const PATCH = async (req: Request, c: Ctx) => getRuntime().teamHandlers.updateMember(req, (await c.params).id);
