import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const POST = async (req: Request, c: Ctx) => getRuntime().teamHandlers.declineAssignment(req, (await c.params).id);
