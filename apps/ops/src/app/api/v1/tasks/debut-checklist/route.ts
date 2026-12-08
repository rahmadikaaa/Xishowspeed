import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const POST = (req: Request) => getRuntime().taskHandlers.generateChecklist(req);
