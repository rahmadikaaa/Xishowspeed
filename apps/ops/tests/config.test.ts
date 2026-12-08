import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "@/infra/config";
import { createLogger } from "@/infra/logger";

describe("loadConfig", () => {
  it("rejects a missing secret with a clear message", () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/OPS_SESSION_SECRET/);
  });

  it("rejects a short or empty secret", () => {
    expect(() => loadConfig({ OPS_SESSION_SECRET: "short" })).toThrow(/at least 32/);
    expect(() => loadConfig({ OPS_SESSION_SECRET: "" })).toThrow(/OPS_SESSION_SECRET/);
  });

  it("applies defaults for a valid secret", () => {
    const c = loadConfig({ OPS_SESSION_SECRET: "x".repeat(32) });
    expect(c).toMatchObject({ OPS_PORT: 3100, OPS_BIND_HOST: "127.0.0.1", OPS_TZ: "Asia/Jakarta" });
  });
});

describe("logger", () => {
  it("writes JSON with correlation id and redacts secrets", () => {
    const lines: string[] = [];
    const log = createLogger({ write: (l) => lines.push(l), now: () => new Date("2026-01-01T00:00:00Z") });
    log.child({ correlation_id: "c1" }).info("hi", { session_token: "abc" });
    expect(JSON.parse(lines[0] as string)).toEqual({
      ts: "2026-01-01T00:00:00.000Z",
      level: "info",
      msg: "hi",
      correlation_id: "c1",
      session_token: "[redacted]",
    });
  });
});
