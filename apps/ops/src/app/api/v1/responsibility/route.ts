import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().teamHandlers.responsibility(req);
