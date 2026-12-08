import { DomainError } from "./errors";

export type AssignmentStatus = "proposed" | "confirmed" | "declined" | "ended";
export type AssignmentAction = "confirm" | "decline" | "end";

/** design.md section 6.4. Only the owner performs these actions; new rows start `proposed`. Re-proposal creates a new row. */
const NEXT: Record<AssignmentStatus, Partial<Record<AssignmentAction, AssignmentStatus>>> = {
  proposed: { confirm: "confirmed", decline: "declined" },
  confirmed: { end: "ended" },
  declined: {},
  ended: {},
};

export function transitionAssignment(status: AssignmentStatus, action: AssignmentAction): AssignmentStatus {
  const next = NEXT[status][action];
  if (!next) {
    throw new DomainError("INVALID_STATE_TRANSITION", `A ${status} role assignment cannot be ${action === "end" ? "ended" : action + "ed"}.`);
  }
  return next;
}
