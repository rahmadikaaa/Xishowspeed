import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Db } from "./connection";

// Resolved from this file, so it works from scripts, tests, and any cwd.
// Not used by Next route handlers (they only read user_version).
const MIGRATIONS_DIR = path.join(import.meta.dirname, "migrations");

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export function loadMigrations(dir: string = MIGRATIONS_DIR): Migration[] {
  const list = readdirSync(dir)
    .map((name) => ({ name, m: /^(\d+)_.+\.sql$/.exec(name) }))
    .filter((f): f is { name: string; m: RegExpExecArray } => f.m !== null)
    .map((f) => ({ version: Number(f.m[1]), name: f.name, sql: readFileSync(path.join(dir, f.name), "utf8") }))
    .sort((a, b) => a.version - b.version);
  list.forEach((m, i) => {
    if (m.version !== i + 1) throw new Error(`Migration numbering gap or duplicate at ${m.name}`);
  });
  return list;
}

/** Applies pending migrations in order. Each runs in a transaction that also bumps user_version. Returns the new version. */
export function migrate(db: Db, migrations: Migration[] = loadMigrations()): number {
  const current = db.pragma("user_version", { simple: true }) as number;
  const latest = migrations.length;
  if (current > latest) {
    throw new Error(`Database schema version ${current} is newer than this code supports (${latest}). Upgrade the app.`);
  }
  for (const m of migrations.slice(current)) {
    db.transaction(() => {
      db.exec(m.sql);
      db.pragma(`user_version = ${m.version}`);
    })();
  }
  return latest;
}
