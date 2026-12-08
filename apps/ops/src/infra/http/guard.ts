import { DomainError } from "@/domain/errors";
import { can, type Permission, type SystemRole } from "@/infra/auth/permissions";
import { assertSafeMutation } from "./http";

export const SESSION_COOKIE = "ops_session";

export interface Actor {
  sessionId: string;
  memberId: string;
  username: string;
  displayName: string;
  systemRole: SystemRole;
  correlationId: string;
}

interface Authenticator {
  authenticate(token: string): Omit<Actor, "correlationId"> | null;
}

export function readSessionToken(req: Request): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=") || null;
  }
  return null;
}

export function createGuard(auth: Authenticator) {
  /** Mutation checks, then session (401), then permission (403). Pass "authenticated" for any signed-in role. */
  function requirePermission(req: Request, permission: Permission | "authenticated", correlationId: string): Actor {
    assertSafeMutation(req);
    const token = readSessionToken(req);
    const session = token ? auth.authenticate(token) : null;
    if (!session) throw new DomainError("UNAUTHENTICATED", "Authentication required.");
    if (permission !== "authenticated" && !can(session.systemRole, permission)) {
      throw new DomainError("FORBIDDEN", "You do not have permission to do this.");
    }
    return { ...session, correlationId };
  }
  return { requirePermission };
}

export type Guard = ReturnType<typeof createGuard>;
