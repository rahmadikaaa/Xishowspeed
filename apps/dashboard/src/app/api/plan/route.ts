import { loadPlanFile } from "@/data/plan-source/file";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await loadPlanFile(process.env.DASHBOARD_PLAN_FILE);
  if (r.ok) return Response.json(r.bundle);
  return Response.json({ error: { code: r.code, message: r.message, issues: r.issues } }, { status: r.status });
}