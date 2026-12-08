import { describe, expect, it } from "vitest";
import { DomainError } from "@/domain/errors";
import { transitionAssignment, type AssignmentAction, type AssignmentStatus } from "@/domain/team";

const STATUSES: AssignmentStatus[] = ["proposed", "confirmed", "declined", "ended"];
const ACTIONS: AssignmentAction[] = ["confirm", "decline", "end"];
const ALLOWED: Record<string, AssignmentStatus> = {
  "proposed:confirm": "confirmed",
  "proposed:decline": "declined",
  "confirmed:end": "ended",
};

describe("role assignment transition table (design 6.4)", () => {
  for (const s of STATUSES) {
    for (const a of ACTIONS) {
      const next = ALLOWED[`${s}:${a}`];
      it(`${s} + ${a} -> ${next ?? "INVALID_STATE_TRANSITION"}`, () => {
        if (next) expect(transitionAssignment(s, a)).toBe(next);
        else expect(() => transitionAssignment(s, a)).toThrow(expect.objectContaining({ code: "INVALID_STATE_TRANSITION" }));
      });
    }
  }
  it("throws a DomainError", () => {
    expect(() => transitionAssignment("ended", "confirm")).toThrow(DomainError);
  });
});
