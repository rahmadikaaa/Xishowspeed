"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { callApi } from "@/lib/api";
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const r = await callApi("POST", "/api/v1/auth/login", { username: d.get("username"), password: d.get("password") });
    if (!r.ok) return setError(r.message);
    router.replace("/");
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="grid w-full max-w-sm gap-3">
      <label className="grid gap-1 text-sm">Nama pengguna<input name="username" autoComplete="username" required className="rounded border px-2 py-1.5" /></label>
      <label className="grid gap-1 text-sm">Kata sandi<input name="password" type="password" autoComplete="current-password" required className="rounded border px-2 py-1.5" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="rounded bg-neutral-900 px-3 py-2 text-white">Masuk</button>
    </form>
  );
}