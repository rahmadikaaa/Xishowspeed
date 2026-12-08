import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { SESSION_COOKIE } from "@/infra/http/guard";
import { getRuntime } from "@/infra/runtime";
import { id } from "@/i18n/id";
export const dynamic = "force-dynamic";
export default async function LoginPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token && getRuntime().services.auth.authenticate(token)) redirect("/");
  return (
    <main className="mx-auto grid min-h-screen max-w-sm content-center gap-4 p-6">
      <h1 className="text-xl font-semibold">{id.appName}</h1>
      <LoginForm />
    </main>
  );
}