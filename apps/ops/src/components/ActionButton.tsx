"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/lib/api";
/** A button that sends one JSON request and refreshes the page. */
export function ActionButton(p: { url: string; label: string; body?: unknown; method?: string; confirm?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    if (p.confirm && !window.confirm(p.confirm)) return;
    setBusy(true);
    setError(null);
    const r = await callApi(p.method ?? "POST", p.url, p.body ?? {});
    setBusy(false);
    if (!r.ok) return setError(r.message);
    router.refresh();
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <button onClick={run} disabled={busy} className="w-fit rounded border border-neutral-400 px-2 py-1 text-sm hover:bg-neutral-100 disabled:opacity-50">{p.label}</button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}