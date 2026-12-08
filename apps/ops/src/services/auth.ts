import { createHash, randomBytes } from "node:crypto";
import { DomainError } from "@/domain/errors";
import { hashPassword, passwordPolicyError, verifyPassword } from "@/infra/auth/password";
import type { LoginLimiter } from "@/infra/auth/ratelimit";
import type { SystemRole } from "@/infra/auth/permissions";
import type { Clock } from "@/infra/clock";
import type { Db } from "@/infra/db/connection";
import * as repo from "@/infra/db/repositories/auth";
import type { IdGenerator } from "@/infra/ids";
import type { Logger } from "@/infra/logger";

export const IDLE_TIMEOUT_MS = 8 * 3_600_000;
export const ABSOLUTE_TIMEOUT_MS = 7 * 24 * 3_600_000;
const INVALID_LOGIN = "Invalid username or password."; // same text for unknown user and wrong password

export interface Session {
  sessionId: string;
  memberId: string;
  username: string;
  displayName: string;
  systemRole: SystemRole;
}

export interface AuthDeps {
  db: Db;
  clock: Clock;
  ids: IdGenerator;
  logger: Logger;
  limiter: LoginLimiter;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

let dummyHash: Promise<string> | undefined; // verified against when the user is unknown, to equalise timing

export function normalizeUsername(u: string): string {
  return u.trim().toLowerCase();
}

export function createAuthService(d: AuthDeps) {
  return {
    async login(rawUsername: string, password: string, ip: string): Promise<{ token: string; session: Session }> {
      const username = normalizeUsername(rawUsername);
      const key = `${username}|${ip}`;
      if (d.limiter.isBlocked(key)) {
        d.logger.warn("auth.login.rate_limited", { username });
        throw new DomainError("RATE_LIMITED", "Too many failed logins. Try again later.");
      }
      const member = repo.findMemberByUsername(d.db, username);
      dummyHash ??= hashPassword("dummy-password-for-timing");
      const ok = await verifyPassword(password, member?.password_hash ?? (await dummyHash));
      if (!member || !member.active || !ok) {
        d.limiter.recordFailure(key);
        d.logger.warn("auth.login.failed", { username });
        throw new DomainError("UNAUTHENTICATED", INVALID_LOGIN);
      }
      d.limiter.reset(key);
      const token = randomBytes(32).toString("base64url");
      const now = d.clock.now();
      const sessionId = d.ids.next();
      repo.insertSession(d.db, {
        id: sessionId,
        memberId: member.id,
        tokenHash: sha256(token),
        now: now.toISOString(),
        expiresAt: new Date(now.getTime() + ABSOLUTE_TIMEOUT_MS).toISOString(),
      });
      d.logger.info("auth.login.ok", { username, member_id: member.id });
      return {
        token,
        session: {
          sessionId,
          memberId: member.id,
          username: member.username,
          displayName: member.display_name,
          systemRole: member.system_role,
        },
      };
    },

    /** Returns the live session for a cookie token, or null if unknown, revoked, or expired. */
    authenticate(token: string): Session | null {
      const row = repo.findSessionByTokenHash(d.db, sha256(token));
      if (!row || row.revoked_at || !row.active) return null;
      const now = d.clock.now().getTime();
      if (now >= Date.parse(row.expires_at)) return null;
      if (now - Date.parse(row.last_seen_at) >= IDLE_TIMEOUT_MS) return null;
      repo.touchSession(d.db, row.id, d.clock.now().toISOString());
      return {
        sessionId: row.id,
        memberId: row.member_id,
        username: row.username,
        displayName: row.display_name,
        systemRole: row.system_role,
      };
    },

    logout(sessionId: string): void {
      repo.revokeSession(d.db, sessionId, d.clock.now().toISOString());
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

const USERNAME_RE = /^[a-z0-9._-]{3,64}$/;

/** Creates the single owner. Used by `npm run seed:owner`. */
export async function createOwner(
  d: Pick<AuthDeps, "db" | "clock" | "ids">,
  input: { username: string; displayName: string; password: string },
): Promise<string> {
  const username = normalizeUsername(input.username);
  if (!USERNAME_RE.test(username)) throw new DomainError("VALIDATION_ERROR", "Username must be 3-64 characters: a-z, 0-9, . _ -");
  if (!input.displayName.trim()) throw new DomainError("VALIDATION_ERROR", "Display name is required.");
  const policy = passwordPolicyError(input.password);
  if (policy) throw new DomainError("VALIDATION_ERROR", policy);
  if (repo.ownerExists(d.db)) throw new DomainError("CONFLICT", "An owner already exists.");
  const passwordHash = await hashPassword(input.password);
  const id = d.ids.next();
  const now = d.clock.now().toISOString();
  d.db.transaction(() => {
    repo.insertOwner(d.db, { id, displayName: input.displayName.trim(), username, passwordHash, now });
    repo.insertAudit(d.db, {
      id: d.ids.next(), at: now, actor: id, action: "member.create_owner", entity: "member", entityId: id,
      correlationId: d.ids.next(),
    });
  })();
  return id;
}
