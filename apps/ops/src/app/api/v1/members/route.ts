import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => getRuntime().teamHandlers.listMembers(req);
export const POST = (req: Request) => getRuntime().teamHandlers.createMember(req);
