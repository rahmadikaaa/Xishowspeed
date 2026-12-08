import Link from "next/link";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { id } from "@/i18n/id";
import { requireSession } from "@/lib/session";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: ReactNode }) {
  const s = await requireSession();
  return (
    <div className="mx-auto max-w-6xl p-4">
      <header className="mb-4 flex flex-wrap items-center gap-3 border-b pb-3">
        <strong>{id.appName}</strong>
        <nav className="flex gap-3 text-sm">
          <Link href="/" className="underline">{id.nav.dashboard}</Link>
          <Link href="/content" className="underline">{id.nav.content}</Link>
          <Link href="/team" className="underline">{id.nav.team}</Link>
        </nav>
        <span className="ml-auto text-sm text-neutral-600">{s.displayName} ({s.systemRole})</span>
        <LogoutButton />
      </header>
      {children}
    </div>
  );
}