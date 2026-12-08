/** Browser helper for the /api/v1 endpoints. Returns an Indonesian-neutral message from the server's error envelope. */
export async function callApi(method: string, url: string, body?: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { ok: false, message: data?.error?.message ?? `Gagal (${res.status}).` };
  } catch {
    return { ok: false, message: "Tidak dapat menghubungi server." };
  }
}