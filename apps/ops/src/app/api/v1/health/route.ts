import { NextResponse } from "next/server";
import pkg from "../../../../../package.json";
import { readSchemaVersion } from "@/infra/db/connection";
export const dynamic = "force-dynamic";
export function GET(): NextResponse {
  const schema_version = readSchemaVersion(process.env.OPS_DB_PATH || "data/ops.db");
  return NextResponse.json({ status: "ok", version: pkg.version, schema_version });
}
