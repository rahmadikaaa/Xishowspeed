"use client";
import { useState } from "react";
export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true), () => setDone(false))}
      className="rounded border border-neutral-400 px-2 py-0.5 text-xs hover:bg-neutral-100"
    >
      {done ? "Tersalin" : "Salin"}
    </button>
  );
}