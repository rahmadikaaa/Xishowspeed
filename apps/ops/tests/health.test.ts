import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/health/route";
import { openDb } from "@/infra/db/connection";
import { migrate } from "@/infra/db/migrate";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

describe("GET /api/v1/health", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns schema_version 0 when no database exists", async () => {
    vi.stubEnv("OPS_DB_PATH", path.join(tmpdir(), "ops-missing", "none.db"));
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", version: "0.1.0", schema_version: 0 });
  });

  it("returns the real user_version", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "ops-health-"));
    try {
      const file = path.join(dir, "h.db");
      const db = openDb(file);
      migrate(db);
      db.close();
      vi.stubEnv("OPS_DB_PATH", file);
      expect((await GET().json()).schema_version).toBe(5);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
