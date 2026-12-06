import type { ApiErrorBody } from "@/model/runtime";

/** Gap IDs from requirements §9, used to explain a missing capability. */
export type GapId = "G-01" | "G-02" | "G-03" | "G-04" | "G-05" | "G-06";

export type AdapterErrorKind =
  | "api" // Core answered with an error envelope
  | "network" // Core not reachable
  | "shape" // response or file violates the expected shape
  | "unavailable" // capability not provided by this source
  | "config";

/** Typed error from a ReadPort. Views show code, message and correlation id only (FR-DB-NAV-003.2). */
export class AdapterError extends Error {
  constructor(
    readonly kind: AdapterErrorKind,
    message: string,
    readonly details: {
      status?: number;
      api?: ApiErrorBody;
      endpoint?: string;
      issues?: string[];
      gap?: GapId;
    } = {},
  ) {
    super(message);
    this.name = "AdapterError";
  }
  get isNotFound() {
    return this.kind === "api" && this.details.status === 404;
  }
}
