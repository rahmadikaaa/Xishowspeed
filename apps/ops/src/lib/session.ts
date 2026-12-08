import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/infra/http/guard";
import { can, type Permission } from "@/infra/auth/permissions";
import { getRuntime } from "@/infra/runtime";
/** Server pages: the signed-in member, or a redirect to the login page. Server-side permissions still guard every API write. */
export async function requireSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? getRuntime().services.auth.authenticate(token) : null;
  if (!session) redirect("/login");
  return { ...session, can: (p: Permission) => can(session.systemRole, p) };
}
export type PageSession = Awaited<ReturnType<typeof requireSession>>;