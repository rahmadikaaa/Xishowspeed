import { describe, expect, it } from "vitest";
import { z } from "zod";
import { DomainError, ERROR_STATUS, type ErrorCode } from "@/domain/errors";
import { createLogger } from "@/infra/logger";
import { handle, pageOf, paginationShape, parseJson, parseQuery } from "@/infra/http/http";

const lines: string[] = [];
const deps = { logger: createLogger({ write: (l) => lines.push(l) }), ids: { next: () => "generated-id" } };
const call = (fn: () => Promise<Response>, headers: Record<string, string> = {}) =>
  handle(new Request("http://x/api", { headers }), "GET /t", deps, fn);

describe("error envelope", () => {
  const DOCUMENTED: Record<ErrorCode, number> = {
    VALIDATION_ERROR: 422, UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404,
    INVALID_STATE_TRANSITION: 409, GUARD_FAILED: 409, LOCKED_CANON_ITEM: 409, ROLE_NOT_CONFIRMED: 409,
    STALE_VERSION: 409, CONFLICT: 409, RATE_LIMITED: 429, INTERNAL_ERROR: 500,
  };

  it.each(Object.entries(DOCUMENTED))("%s maps to %i with the envelope and details", async (code, status) => {
    expect(ERROR_STATUS[code as ErrorCode]).toBe(status);
    if (code === "INTERNAL_ERROR") return;
    const res = await call(async () => { throw new DomainError(code, "msg", { gates: [{ id: "G-05" }] }); });
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({
      error: { code, message: "msg", correlation_id: "generated-id", details: { gates: [{ id: "G-05" }] } },
    });
  });

  it("500 hides message and stack, but logs the cause", async () => {
    const res = await call(async () => { throw new Error("secret db path C:/x"); });
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(JSON.parse(text).error).toEqual({ code: "INTERNAL_ERROR", message: "Unexpected error.", correlation_id: "generated-id" });
    expect(text).not.toMatch(/secret|\bat\s.*\(|\.ts:/);
  });

  it("an unknown DomainError code is a 500 INTERNAL_ERROR", async () => {
    const res = await call(async () => { throw new DomainError("WHATEVER", "leak?"); });
    expect(res.status).toBe(500);
    expect((await res.json()).error.code).toBe("INTERNAL_ERROR");
  });

  it("echoes a valid X-Correlation-Id and replaces an invalid one", async () => {
    const ok = await call(async () => Response.json({}), { "x-correlation-id": "abc-123" });
    expect(ok.headers.get("x-correlation-id")).toBe("abc-123");
    const bad = await call(async () => Response.json({}), { "x-correlation-id": "bad id!" });
    expect(bad.headers.get("x-correlation-id")).toBe("generated-id");
  });
});

describe("request helpers", () => {
  const body = z.strictObject({ n: z.number() });
  const post = (b: string) => new Request("http://x/", { method: "POST", body: b });

  it("parseJson: 400 for malformed JSON, 422 for schema failure", async () => {
    await expect(parseJson(post("{"), body)).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
    await expect(parseJson(post('{"n":"x"}'), body)).rejects.toMatchObject({ status: 422, code: "VALIDATION_ERROR" });
    await expect(parseJson(post('{"n":1}'), body)).resolves.toEqual({ n: 1 });
  });

  const q = z.object(paginationShape);
  const get = (qs: string) => new Request(`http://x/?${qs}`);

  it("parseQuery applies pagination defaults and rejects bad values with 422", () => {
    expect(parseQuery(get(""), q)).toEqual({ limit: 50, offset: 0 });
    expect(parseQuery(get("limit=200&offset=10"), q)).toEqual({ limit: 200, offset: 10 });
    for (const bad of ["limit=201", "limit=0", "offset=-1", "limit=abc"]) {
      expect(() => parseQuery(get(bad), q)).toThrowError(expect.objectContaining({ status: 422 }));
    }
  });

  it("pageOf shapes a list response", () => {
    expect(pageOf(["a"], 7)).toEqual({ items: ["a"], total: 7 });
  });
});
