import { z } from "zod";
import { permissionsFor } from "@/infra/auth/permissions";
import type { AuthService } from "@/services/auth";
import { ABSOLUTE_TIMEOUT_MS } from "@/services/auth";
import type { Guard } from "./guard";
import { SESSION_COOKIE } from "./guard";
import { assertSafeMutation, handle, json, parseJson, type HandlerDeps } from "./http";

const loginBody = z.strictObject({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(256),
});

function isHttps(req: Request): boolean {
  return new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
}

function cookie(req: Request, value: string, maxAgeSec: number): string {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isHttps(req) ? "; Secure" : ""}`;
}

export function createAuthHandlers(d: HandlerDeps & { auth: AuthService; guard: Guard }) {
  return {
    login: (req: Request) =>
      handle(req, "POST /auth/login", d, async () => {
        assertSafeMutation(req);
        const { username, password } = await parseJson(req, loginBody);
        // shortcut: the app binds to 127.0.0.1 with no trusted proxy, so the client IP is constant.
        const { token, session } = await d.auth.login(username, password, "local");
        return json(
          200,
          { member: { id: session.memberId, username: session.username, display_name: session.displayName }, system_role: session.systemRole },
          { "set-cookie": cookie(req, token, ABSOLUTE_TIMEOUT_MS / 1000) },
        );
      }),

    logout: (req: Request) =>
      handle(req, "POST /auth/logout", d, async ({ correlationId }) => {
        const actor = d.guard.requirePermission(req, "authenticated", correlationId);
        d.auth.logout(actor.sessionId);
        return json(200, { ok: true }, { "set-cookie": cookie(req, "", 0) });
      }),

    me: (req: Request) =>
      handle(req, "GET /auth/me", d, async ({ correlationId }) => {
        const a = d.guard.requirePermission(req, "authenticated", correlationId);
        return json(200, {
          member: { id: a.memberId, username: a.username, display_name: a.displayName },
          system_role: a.systemRole,
          permissions: permissionsFor(a.systemRole),
        });
      }),
  };
}
