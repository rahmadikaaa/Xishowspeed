import { z, type ZodType } from "zod";
import { DomainError, ERROR_STATUS } from "@/domain/errors";
import type { IdGenerator } from "@/infra/ids";
import type { Logger } from "@/infra/logger";

/** An error with an explicit HTTP status (boundary checks). Service errors are mapped by code below. */
export class ApiError extends DomainError {
  constructor(
    readonly status: number,
    code: string,
    message: string,
  ) {
    super(code, message);
  }
}

/** HTTP status for a service error code. Unknown codes are 500 and surface as INTERNAL_ERROR. */
export const statusOf = (code: string): number => (ERROR_STATUS as Record<string, number>)[code] ?? 500;

export function json(status: number, body: unknown, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers });
}

const MAX_BODY_BYTES = 16 * 1024;

/** Parses a JSON body: 400 for malformed or oversize, 422 for schema failures. */
export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new ApiError(400, "VALIDATION_ERROR", "Request body is too large.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Request body is not valid JSON.");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", "Request body failed validation.");
  return parsed.data;
}

/** Mutations must be JSON and same-origin (CSRF defence together with SameSite=Lax). */
export function assertSafeMutation(req: Request): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    throw new ApiError(400, "VALIDATION_ERROR", "Content-Type must be application/json.");
  }
  const origin = req.headers.get("origin");
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    /* treated as mismatch */
  }
  if (!originHost || originHost !== (req.headers.get("host") ?? new URL(req.url).host)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Origin does not match this host.");
  }
}

export interface HandlerDeps {
  logger: Logger;
  ids: IdGenerator;
}

/** Wraps a handler: correlation id in and out, error envelope, one structured log line per request. */
export async function handle(
  req: Request,
  route: string,
  deps: HandlerDeps,
  fn: (ctx: { correlationId: string }) => Promise<Response>,
): Promise<Response> {
  const started = Date.now();
  const inbound = req.headers.get("x-correlation-id");
  const correlationId = inbound && /^[\w-]{1,64}$/.test(inbound) ? inbound : deps.ids.next();
  let res: Response;
  try {
    res = await fn({ correlationId });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : e instanceof DomainError ? statusOf(e.code) : 500;
    const known = status !== 500 && e instanceof DomainError;
    if (!known) deps.logger.error("request.unhandled", { correlation_id: correlationId, route, error: String(e) });
    res = json(status, {
      error: {
        code: known ? (e as DomainError).code : "INTERNAL_ERROR",
        message: known ? (e as DomainError).message : "Unexpected error.",
        correlation_id: correlationId,
        ...(known && (e as DomainError).details !== undefined ? { details: (e as DomainError).details } : {}),
      },
    });
  }
  res.headers.set("x-correlation-id", correlationId);
  deps.logger.info("request", {
    correlation_id: correlationId, route, status: res.status, duration_ms: Date.now() - started,
  });
  return res;
}

/** Validates URL query parameters against a schema: 422 on failure. */
export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  const parsed = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", "Query parameters failed validation.");
  return parsed.data;
}

/** `limit` (default 50, max 200) and `offset` (default 0), design.md section 7. Merge into a list query schema. */
export const paginationShape = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
};
export type Pagination = { limit: number; offset: number };

export function pageOf<T>(items: T[], total: number): { items: T[]; total: number } {
  return { items, total };
}
