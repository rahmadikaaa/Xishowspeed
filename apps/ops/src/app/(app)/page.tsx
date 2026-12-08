import Link from "next/link";
import { Badge } from "@/components/Badge";
import { TASK_STATUSES } from "@/domain/task";
import { DomainError } from "@/domain/errors";
import { id, label } from "@/i18n/id";
import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
const today = () => new Date().toLocaleDateString("sv", { timeZone: "Asia/Jakarta" });
export default function Dashboard() {
  const { workspace, content, task } = getRuntime().services;
  let overview;
  try {
    overview = workspace.overview();
  } catch (e) {
    if (!(e instanceof DomainError)) throw e;
    return <p>Proyek belum diisi. Jalankan <code>npm run seed</code>.</p>;
  }
  const items = content.list({ limit: 200, offset: 0 }).items;
  const tasks = task.list({ limit: 200, offset: 0 }).items;
  const open = tasks.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.due_date && t.due_date < today());
  const blocked = tasks.filter((t) => t.status === "blocked");
  const p = overview.project;
  return (
    <main className="grid gap-6">
      <section>
        <h1 className="text-2xl font-semibold">{p.name}</h1>
        <p className="text-neutral-700">{p.identity_line}</p>
        <p className="mt-1 text-sm">Status proyek: <Badge>{label(id.projectStatus, p.status)}</Badge> · Pemilik: {overview.owner?.display_name ?? "belum ada"}</p>
        <p className="text-sm text-neutral-600">Kanon: {overview.canon_total} butir ({overview.canon_locked} terkunci) · Pagar pengaman aktif: {overview.guardrails_active}</p>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Status produksi</h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {TASK_STATUSES.map((s) => (
            <li key={s} className="rounded border px-3 py-1">{id.taskStatus[s]}: <strong>{tasks.filter((t) => t.status === s).length}</strong></li>
          ))}
        </ul>
        {(overdue.length > 0 || blocked.length > 0) && (
          <p className="mt-2 text-sm text-red-700">Perlu perhatian: {overdue.length} tugas lewat tenggat, {blocked.length} terhambat.</p>
        )}
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Konten</h2>
        <ul className="grid gap-2">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded border p-3">
              <Link href={`/content/${c.id}`} className="font-medium underline">{c.code} {c.title}</Link>
              <Badge tone={c.status === "approved" ? "good" : "neutral"}>{label(id.contentStatus, c.status)}</Badge>
              <span className="ml-auto text-sm text-neutral-600">{tasks.filter((t) => t.content_id === c.id && t.status === "done").length}/{tasks.filter((t) => t.content_id === c.id).length} tugas selesai</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}