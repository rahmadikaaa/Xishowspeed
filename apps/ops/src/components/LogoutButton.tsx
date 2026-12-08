"use client";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api";
export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => { await callApi("POST", "/api/v1/auth/logout"); router.replace("/login"); router.refresh(); }}
      className="rounded border border-neutral-400 px-2 py-1 text-sm hover:bg-neutral-100"
    >
      Keluar
    </button>
  );
}