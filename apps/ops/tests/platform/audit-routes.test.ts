import { describe, expect, it } from "vitest";
import { ROUTE_PERMISSIONS } from "@/infra/auth/permissions";
import { systemClock } from "@/infra/clock";
import { withTransaction, type TxDeps } from "@/infra/db/transaction";
import { uuidGenerator } from "@/infra/ids";
import { createTestDb } from "../helpers/db";
import { AUDIT_EXEMPT, AUDIT_PROBES, type AuditProbe } from "./audit-probes";

const mutating = (routes: string[]) => routes.filter((k) => !k.startsWith("GET "));

/** Returns a description of every mutating route that is unprobed or whose probe does not write exactly one audit row. */
export async function auditViolations(
  routes: string[], exempt: Record<string, string>, probes: Record<string, AuditProbe>,
): Promise<string[]> {
  const bad: string[] = [];
  for (const key of mutating(routes).filter((k) => !(k in exempt))) {
    const probe = probes[key];
    if (!probe) { bad.push(`${key}: no audit probe`); continue; }
    const db = createTestDb();
    const count = () => (db.prepare("SELECT COUNT(*) n FROM audit_log").get() as { n: number }).n;
    await probe({ db, clock: systemClock, ids: uuidGenerator });
    if (count() !== 1) bad.push(`${key}: wrote ${count()} audit rows, expected 1`);
  }
  return bad;
}

describe("mutating routes write an audit row", () => {
  const routes = Object.keys(ROUTE_PERMISSIONS);

  it("every mutating route has a probe or a documented exemption, and each probe writes one audit row", async () => {
    expect(await auditViolations(routes, AUDIT_EXEMPT, AUDIT_PROBES)).toEqual([]);
  });

  it("exemptions and probes refer to registered mutating routes", () => {
    const m = new Set(mutating(routes));
    expect([...Object.keys(AUDIT_EXEMPT), ...Object.keys(AUDIT_PROBES)].filter((k) => !m.has(k))).toEqual([]);
  });

  it("the checker catches a missing probe and a route that writes no audit row", async () => {
    const fake = ["POST /things", "PATCH /things/{id}"];
    const silent: AuditProbe = () => undefined;
    const ok: AuditProbe = (d: TxDeps) =>
      withTransaction(d, { actorMemberId: null, correlationId: "c" }, () => ({
        result: null, audit: { action: "x", entity: "t", entityId: "1" },
      }));
    expect(await auditViolations(fake, {}, { "POST /things": silent })).toEqual([
      "POST /things: wrote 0 audit rows, expected 1",
      "PATCH /things/{id}: no audit probe",
    ]);
    expect(await auditViolations(fake, {}, { "POST /things": ok, "PATCH /things/{id}": ok })).toEqual([]);
  });
});
