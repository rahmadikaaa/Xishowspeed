import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const domainDir = path.resolve(import.meta.dirname, "../src/domain");
const FORBIDDEN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["'](next(?:\/[^"']*)?|better-sqlite3|[^"']*\binfra(?:\/[^"']*)?)["']/g;

export function findViolations(source: string): string[] {
  return [...source.matchAll(FORBIDDEN)].map((m) => m[1] as string);
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("domain import boundary", () => {
  it("detects forbidden imports", () => {
    expect(findViolations(`import x from "next/server";`)).toEqual(["next/server"]);
    expect(findViolations(`import Db from "better-sqlite3";`)).toEqual(["better-sqlite3"]);
    expect(findViolations(`import { a } from "@/infra/config";`)).toEqual(["@/infra/config"]);
    expect(findViolations(`import { a } from "../infra/db/x";`)).toEqual(["../infra/db/x"]);
    expect(findViolations(`import { a } from "./gates";`)).toEqual([]);
  });

  it("src/domain imports nothing from next, better-sqlite3, or infra", () => {
    const bad = files(domainDir).flatMap((f) =>
      findViolations(readFileSync(f, "utf8")).map((v) => `${path.relative(domainDir, f)} -> ${v}`),
    );
    expect(bad).toEqual([]);
  });
});
