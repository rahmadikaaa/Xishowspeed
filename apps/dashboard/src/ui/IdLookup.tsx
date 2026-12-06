"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Opens a record by id. Used where the source cannot list records (G-01, G-02). */
export function IdLookup({ label, basePath }: { label: string; basePath: string }) {
  const router = useRouter();
  const [v, setV] = useState("");
  return (
    <form
      className="mt-3 flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) router.push(`${basePath}/${encodeURIComponent(v.trim())}`);
      }}
    >
      <label className="text-sm">
        {label} <input className="ml-1 rounded border px-2 py-1" value={v} onChange={(e) => setV(e.target.value)} />
      </label>
      <button type="submit" className="rounded border px-2 py-1 text-sm">Open</button>
    </form>
  );
}