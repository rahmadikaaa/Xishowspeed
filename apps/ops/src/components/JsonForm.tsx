"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { callApi } from "@/lib/api";
export interface Field {
  name: string;
  label: string;
  kind?: "text" | "textarea" | "select" | "date" | "checkbox" | "number";
  options?: readonly { value: string; label: string }[];
  required?: boolean;
  /** Empty value is sent as null instead of being left out. */
  nullable?: boolean;
  defaultValue?: string | number | boolean | null;
}
/** One generic form that sends JSON to the API and refreshes the page. All rules are enforced server-side. */
export function JsonForm(p: { url: string; method?: string; fields: readonly Field[]; submit: string; extra?: Record<string, unknown>; onDone?: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = { ...p.extra };
    for (const f of p.fields) {
      if (f.kind === "checkbox") { body[f.name] = data.get(f.name) === "on"; continue; }
      const raw = String(data.get(f.name) ?? "").trim();
      if (raw === "") { if (f.nullable) body[f.name] = null; else if (f.required) body[f.name] = ""; continue; }
      body[f.name] = f.kind === "number" ? Number(raw) : raw;
    }
    setBusy(true);
    setError(null);
    const r = await callApi(p.method ?? "POST", p.url, body);
    setBusy(false);
    if (!r.ok) return setError(r.message);
    if (!p.extra) form.reset();
    p.onDone?.();
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-2 text-sm">
      {p.fields.map((f) => (
        <label key={f.name} className="grid gap-1">
          <span className="text-neutral-600">{f.label}{f.required ? " *" : ""}</span>
          {f.kind === "textarea" ? (
            <textarea name={f.name} rows={3} required={f.required} defaultValue={String(f.defaultValue ?? "")} className="rounded border px-2 py-1" />
          ) : f.kind === "select" ? (
            <select name={f.name} required={f.required} defaultValue={String(f.defaultValue ?? "")} className="rounded border px-2 py-1">
              {!f.required && <option value="">-</option>}
              {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : f.kind === "checkbox" ? (
            <input type="checkbox" name={f.name} defaultChecked={Boolean(f.defaultValue)} className="h-4 w-4" />
          ) : (
            <input name={f.name} type={f.kind === "date" ? "date" : f.kind === "number" ? "number" : "text"} required={f.required}
              defaultValue={String(f.defaultValue ?? "")} className="rounded border px-2 py-1" />
          )}
        </label>
      ))}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button disabled={busy} className="w-fit rounded bg-neutral-900 px-3 py-1.5 text-white disabled:opacity-50">{p.submit}</button>
    </form>
  );
}