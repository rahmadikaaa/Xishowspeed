// Server-side only: reads the configured plan file. Used by app/api/plan/route.ts. Never talks to the Core.
import { readFile } from "node:fs/promises";
import { parsePlanBundle, type PlanBundle } from "@/model/plan";
import { ValidationError } from "@/model/validate";

export type PlanFileResult =
  | { ok: true; bundle: PlanBundle }
  | { ok: false; status: 404 | 422 | 500; code: "NO_PLAN" | "INVALID_PLAN" | "PLAN_READ_ERROR"; message: string; issues?: string[] };

export async function loadPlanFile(path: string | undefined): Promise<PlanFileResult> {
  if (!path) return { ok: false, status: 404, code: "NO_PLAN", message: "No plan file is configured" };
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    return { ok: false, status: 404, code: "NO_PLAN", message: "The configured plan file could not be read" };
  }
  try {
    return { ok: true, bundle: parsePlanBundle(JSON.parse(text)) };
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, status: 422, code: "INVALID_PLAN", message: "The plan file is invalid", issues: e.issues };
    if (e instanceof SyntaxError) return { ok: false, status: 422, code: "INVALID_PLAN", message: "The plan file is not valid JSON", issues: [e.message] };
    return { ok: false, status: 500, code: "PLAN_READ_ERROR", message: "The plan file could not be processed" };
  }
}