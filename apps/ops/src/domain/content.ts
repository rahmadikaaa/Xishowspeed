import { DomainError } from "./errors";

export const CONTENT_STATUSES = ["idea", "planning", "in_production", "review", "approved", "published"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** Forward one step at a time. Revision loops belong to T-11. */
export function nextContentStatus(from: ContentStatus, to: ContentStatus): ContentStatus {
  if (CONTENT_STATUSES.indexOf(to) !== CONTENT_STATUSES.indexOf(from) + 1) {
    throw new DomainError("INVALID_STATE_TRANSITION", `A content item cannot move from ${from} to ${to}.`);
  }
  return to;
}
