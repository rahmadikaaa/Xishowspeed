/** Error codes and their HTTP status (design.md section 7). VALIDATION_ERROR is 422; boundary checks use ApiError(400). */
export const ERROR_STATUS = {
  VALIDATION_ERROR: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_STATE_TRANSITION: 409,
  GUARD_FAILED: 409,
  LOCKED_CANON_ITEM: 409,
  ROLE_NOT_CONFIRMED: 409,
  STALE_VERSION: 409,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
} as const;
export type ErrorCode = keyof typeof ERROR_STATUS;
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** Optional machine-readable detail, for example the failed gates of GUARD_FAILED. */
    readonly details?: unknown,
  ) {
    super(message);
  }
}
/** Optimistic-lock check: `current` is the stored row_version, `expected` is what the client read. */
export function assertRowVersion(current: number, expected: number): void {
  if (current !== expected) {
    throw new DomainError("STALE_VERSION", "The record changed since you read it. Reload and try again.");
  }
}
