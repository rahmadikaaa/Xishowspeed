import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readConfig } from "@/config";
import { createSource } from "@/data";

afterEach(() => vi.unstubAllGlobals());

describe("NFR-DB-002 testability: the mock source needs no Core, network or credentials", () => {
  it("NFR-DB-002 reads registries and health with fetch disabled", async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error("network used");
    });
    vi.stubGlobal("fetch", fetchSpy);
    const source = createSource(readConfig({ NEXT_PUBLIC_DASHBOARD_SOURCE: "mock" }));
    expect(source.id).toBe("mock");
    expect((await source.listAgents()).length).toBeGreaterThan(0);
    await source.health();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("NFR-DB-008.1 traceability: every requirement has a task, a design section and a test", () => {
  it("NFR-DB-008 scripts/traceability.mjs reports no unreferenced requirement", () => {
    const r = spawnSync(process.execPath, [join(process.cwd(), "scripts", "traceability.mjs")], { encoding: "utf8" });
    expect(r.stdout).toContain("Unreferenced: 0");
    expect(r.status).toBe(0);
  });
});
