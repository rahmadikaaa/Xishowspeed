import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTE_PERMISSIONS } from "@/infra/auth/permissions";

const apiDir = path.resolve(import.meta.dirname, "../../src/app/api/v1");

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? routeFiles(p) : n === "route.ts" ? [p] : [];
  });
}

/** "METHOD /path" keys for every exported HTTP handler under src/app/api/v1. */
export function routeKeys(): string[] {
  return routeFiles(apiDir).flatMap((f) => {
    const urlPath = "/" + path.relative(apiDir, path.dirname(f)).split(path.sep).join("/").replace(/\[(\w+)\]/g, "{$1}");
    const src = readFileSync(f, "utf8");
    const methods = [...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    return methods.map((m) => `${m} ${urlPath}`);
  });
}

describe("route permission coverage", () => {
  it("finds the known routes", () => {
    expect(routeKeys()).toEqual(expect.arrayContaining(["GET /health", "POST /auth/login", "POST /auth/logout", "GET /auth/me"]));
  });

  it("every route handler has a registered permission", () => {
    expect(routeKeys().filter((k) => !(k in ROUTE_PERMISSIONS))).toEqual([]);
  });

  it("registry has no stale entries", () => {
    const keys = new Set(routeKeys());
    expect(Object.keys(ROUTE_PERMISSIONS).filter((k) => !keys.has(k))).toEqual([]);
  });
});
