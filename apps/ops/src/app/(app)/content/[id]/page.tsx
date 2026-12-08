import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { Badge } from "@/components/Badge";
import { CopyButton } from "@/components/CopyButton";
import { GanttChart } from "@/components/GanttChart";
import { JsonForm, type Field } from "@/components/JsonForm";
import { KanbanBoard } from "@/components/KanbanBoard";
import { WorkflowDesigner } from "@/components/WorkflowDesigner";
import { CONTENT_STATUSES } from "@/domain/content";
import { ASSET_TYPES } from "@/domain/asset";
import { CREATIVE_KINDS } from "@/domain/creative";
import { DomainError } from "@/domain/errors";
import { TASK_PRIORITIES } from "@/domain/task";
import { id as t, label } from "@/i18n/id";
import { getRuntime } from "@/infra/runtime";
import { requireSession } from "@/lib/session";
export const dynamic = "force-dynamic";
const opts = (g: Record<string, string>, keys: readonly string[]) => keys.map((k) => ({ value: k, label: g[k] ?? k }));
const isUrl = (v: string) => /^https?:\/\/\S+$/i.test(v);
const NEXT_LABEL: Record<string, string> = { planning: "Mulai perencanaan", in_production: "Mulai produksi", review: "Ajukan ke review", approved: "Setujui", published: "Tandai dipublikasikan" };
type Tab = keyof typeof t.tabs;
export default async function ContentDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; wf?: string }> }) {
  const { id } = await params;
  const tab = (Object.keys(t.tabs).includes((await searchParams).tab ?? "") ? (await searchParams).tab : "ringkasan") as Tab;
  const s = await requireSession();
  const sv = getRuntime().services;
  let c;
  try {
    c = sv.content.get(id);
  } catch (e) {
    if (e instanceof DomainError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const team = sv.team.responsibility().members.filter((m) => m.active);
  const names = Object.fromEntries(team.map((m) => [m.id, m.display_name]));
  const eligible = team.filter((m) => m.roles.some((r) => r.status === "confirmed"));
  const next = CONTENT_STATUSES[CONTENT_STATUSES.indexOf(c.status) + 1];
  const canMove = next && (next !== "approved" || s.can("content.approve")) && s.can("content.write");
  return (
    <main className="grid gap-4">
      <div>
        <p className="text-sm text-neutral-600"><Link href="/content" className="underline">Konten</Link> / {c.code}</p>
        <h1 className="text-2xl font-semibold">{c.title}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={c.status === "approved" ? "good" : "neutral"}>{label(t.contentStatus, c.status)}</Badge>
          <span>Pemilik: {c.owner_member_id ? names[c.owner_member_id] ?? "-" : "-"}</span>
          {canMove && <ActionButton url={`/api/v1/content/${c.id}/transition`} body={{ to: next, expected_version: c.row_version }} label={NEXT_LABEL[next] ?? next} />}
        </p>
      </div>
      <nav className="flex gap-1 border-b text-sm" aria-label="Bagian">
        {(Object.keys(t.tabs) as Tab[]).map((k) => (
          <Link key={k} href={`/content/${c.id}?tab=${k}`} aria-current={k === tab ? "page" : undefined}
            className={`rounded-t px-3 py-1.5 ${k === tab ? "bg-neutral-900 text-white" : "hover:bg-neutral-100"}`}>{t.tabs[k]}</Link>
        ))}
      </nav>
      {tab === "ringkasan" && <Summary c={c} canEdit={s.can("content.write")} />}
      {tab === "kreatif" && <Creative contentId={c.id} canWrite={s.can("content.write")} canApprove={s.can("content.approve")} />}
      {tab === "tugas" && <Tasks contentId={c.id} isDebut={c.content_type === "debut_video"} canWrite={s.can("task.write")} names={names}
        eligible={eligible.map((m) => ({ value: m.id, label: m.display_name }))} />}
      {tab === "alur" && <Workflows contentId={c.id} canWrite={s.can("task.write")} selected={(await searchParams).wf} />}
      {tab === "aset" && <Assets contentId={c.id} canWrite={s.can("asset.write")} />}
      {tab === "review" && <Review contentId={c.id} canWrite={s.can("content.write")} />}
    </main>
  );
}
function Summary({ c, canEdit }: { c: ReturnType<typeof getRuntime>["services"]["content"] extends { get: (i: string) => infer R } ? R : never; canEdit: boolean }) {
  const fields: Field[] = [
    { name: "title", label: "Judul", required: true, defaultValue: c.title },
    { name: "description", label: "Deskripsi", kind: "textarea", defaultValue: c.description },
    { name: "creative_brief", label: "Brief kreatif", kind: "textarea", defaultValue: c.creative_brief },
    { name: "target_platform", label: "Platform", kind: "select", nullable: true, defaultValue: c.target_platform, options: [{ value: "tiktok", label: "TikTok" }, { value: "instagram", label: "Instagram" }, { value: "youtube", label: "YouTube" }] },
    { name: "format", label: "Format", nullable: true, defaultValue: c.format },
  ];
  return (
    <section className="grid gap-3 text-sm">
      <dl className="grid gap-1">
        <dt className="font-medium">Deskripsi</dt><dd className="whitespace-pre-wrap">{c.description || "-"}</dd>
        <dt className="font-medium">Brief kreatif</dt><dd className="whitespace-pre-wrap">{c.creative_brief || "-"}</dd>
        <dt className="font-medium">Platform / format</dt><dd>{c.target_platform ?? "-"} / {c.format ?? "-"}</dd>
      </dl>
      {canEdit && (
        <details><summary className="cursor-pointer font-medium">Ubah</summary>
          <div className="mt-2 max-w-lg"><JsonForm url={`/api/v1/content/${c.id}`} method="PATCH" submit="Simpan" extra={{ expected_version: c.row_version }} fields={fields} /></div>
        </details>
      )}
      <p className="text-neutral-600">Dialog yang disetujui dan keputusan kreatif terkunci tersimpan di kanon dan tidak dapat diubah dari sini.</p>
    </section>
  );
}
function Creative({ contentId, canWrite, canApprove }: { contentId: string; canWrite: boolean; canApprove: boolean }) {
  const sv = getRuntime().services;
  const items = sv.creative.list(contentId);
  const canon = sv.workspace.listCanon({ limit: 200, offset: 0 }).items.filter((i) => i.category === "dialogue" || i.category === "scene_order");
  const fields: Field[] = [
    { name: "kind", label: "Jenis", kind: "select", required: true, options: opts(t.creativeKind, CREATIVE_KINDS) },
    { name: "scene_no", label: "Nomor scene (1-6, hanya untuk scene)", kind: "number" },
    { name: "title", label: "Judul", required: true },
    { name: "body", label: "Isi", kind: "textarea" },
    { name: "url", label: "URL (referensi)", nullable: true },
    { name: "status", label: "Status", kind: "select", options: opts(t.creativeStatus, ["draft", "proposed"]) },
  ];
  return (
    <section className="grid gap-4 text-sm">
      {CREATIVE_KINDS.map((k) => {
        const list = items.filter((i) => i.kind === k);
        return (
          <div key={k}>
            <h2 className="mb-1 font-semibold">{t.creativeKind[k]}</h2>
            {list.length === 0 && <p className="text-neutral-500">Belum ada.</p>}
            <ul className="grid gap-2">
              {list.map((i) => (
                <li key={i.id} className="rounded border p-2">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong>{i.kind === "scene" ? `Scene ${i.scene_no}: ` : ""}{i.title}</strong>
                    <Badge tone={i.status === "approved" ? "good" : i.status === "proposed" ? "warn" : "neutral"}>{label(t.creativeStatus, i.status)}</Badge>
                    {canApprove && (i.status === "draft" || i.status === "proposed") && <ActionButton url={`/api/v1/creative/${i.id}/approve`} label="Setujui" confirm="Teks yang disetujui tidak dapat diubah lagi. Lanjutkan?" />}
                  </p>
                  {i.body && <p className="whitespace-pre-wrap">{i.body}</p>}
                  {i.url && (isUrl(i.url) ? <a href={i.url} target="_blank" rel="noreferrer noopener" className="underline">{i.url}</a> : <span>{i.url}</span>)}
                  {canWrite && i.status !== "approved" && (
                    <details className="mt-1"><summary className="cursor-pointer text-neutral-600">Ubah</summary>
                      <div className="mt-2 max-w-lg">
                        <JsonForm url={`/api/v1/creative/${i.id}`} method="PATCH" submit="Simpan" extra={{ expected_version: i.row_version }}
                          fields={fields.filter((f) => f.name !== "kind" && f.name !== "scene_no" && (i.kind === "reference" ? f.name !== "status" : true))
                            .map((f) => ({ ...f, defaultValue: (i as unknown as Record<string, string | null>)[f.name] }))} />
                      </div>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {canWrite && (
        <details><summary className="cursor-pointer font-medium">Tambah materi kreatif</summary>
          <div className="mt-2 max-w-lg"><JsonForm url={`/api/v1/content/${contentId}/creative`} submit="Tambah" fields={fields} /></div>
        </details>
      )}
      <div>
        <h2 className="mb-1 font-semibold">Kanon (hanya baca)</h2>
        <ul className="grid gap-1">
          {canon.map((i) => (
            <li key={i.id} className="rounded bg-neutral-50 p-2">
              <span className="text-xs text-neutral-500">{i.scene_no ? `Scene ${i.scene_no} · ` : ""}{i.status}{i.locked ? " · terkunci" : ""}</span>
              <p className="whitespace-pre-wrap">{i.body}</p>
            </li>
          ))}
          {canon.length === 0 && <li className="text-neutral-500">Kanon belum diisi.</li>}
        </ul>
      </div>
    </section>
  );
}
function Tasks({ contentId, isDebut, canWrite, names, eligible }: { contentId: string; isDebut: boolean; canWrite: boolean; names: Record<string, string>; eligible: { value: string; label: string }[] }) {
  const tasks = getRuntime().services.task.list({ content_id: contentId, limit: 200, offset: 0 }).items;
  const fields: Field[] = [
    { name: "title", label: "Judul", required: true },
    { name: "description", label: "Deskripsi", kind: "textarea" },
    { name: "assignee_member_id", label: "Penanggung jawab (peran terkonfirmasi)", kind: "select", options: eligible },
    { name: "priority", label: "Prioritas", kind: "select", options: opts(t.priority, TASK_PRIORITIES) },
    { name: "start_date", label: "Mulai", kind: "date" },
    { name: "due_date", label: "Tenggat", kind: "date" },
    { name: "is_milestone", label: "Milestone", kind: "checkbox" },
  ];
  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-semibold">Papan tugas</h2>
        {canWrite && isDebut && <ActionButton url="/api/v1/tasks/debut-checklist" body={{ content_id: contentId }} label="Buat daftar tugas debut" />}
      </div>
      <KanbanBoard tasks={tasks} members={names} canWrite={canWrite} />
      <div>
        <h2 className="mb-2 font-semibold">Timeline (Gantt)</h2>
        <GanttChart tasks={tasks} />
      </div>
      {canWrite && (
        <details><summary className="cursor-pointer text-sm font-medium">Tambah tugas</summary>
          <div className="mt-2 max-w-lg"><JsonForm url="/api/v1/tasks" submit="Tambah tugas" extra={{ content_id: contentId }} fields={fields} /></div>
        </details>
      )}
    </section>
  );
}
function Workflows({ contentId, canWrite, selected }: { contentId: string; canWrite: boolean; selected?: string }) {
  const { workflow } = getRuntime().services;
  const list = workflow.list(contentId);
  const wf = selected && list.some((w) => w.id === selected) ? workflow.get(selected) : null;
  return (
    <section className="grid gap-3 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <Link href={`/content/${contentId}?tab=alur`} className="underline">Alur kerja baru</Link>
        {list.map((w) => <Link key={w.id} href={`/content/${contentId}?tab=alur&wf=${w.id}`} className="rounded border px-2 py-0.5 underline">{w.name}</Link>)}
      </p>
      <WorkflowDesigner key={`${wf?.id}:${wf?.updated_at}`} contentId={contentId} workflowId={wf?.id ?? null} canWrite={canWrite}
        initial={wf ? { name: wf.name, nodes: wf.nodes } : { name: "", nodes: [] }} plan={wf?.plan ?? []} />
      <p className="text-neutral-600">Tugas yang dihasilkan muncul di tab Tugas (papan, timeline, dan urutan ketergantungan).</p>
    </section>
  );
}
function Assets({ contentId, canWrite }: { contentId: string; canWrite: boolean }) {
  const assets = getRuntime().services.asset.list({ content_id: contentId, limit: 200, offset: 0 }).items;
  const fields: Field[] = [
    { name: "name", label: "Nama", required: true },
    { name: "asset_type", label: "Jenis", kind: "select", required: true, options: opts(t.assetType, ASSET_TYPES) },
    { name: "location", label: "Lokasi (path lokal atau URL)", required: true },
    { name: "description", label: "Deskripsi", kind: "textarea" },
    { name: "ai_generated", label: "Dibuat dengan AI", kind: "checkbox" },
    { name: "disclosure_note", label: "Catatan pengungkapan (wajib untuk aset AI)", nullable: true },
  ];
  return (
    <section className="grid gap-4 text-sm">
      <table className="w-full text-left">
        <thead><tr className="border-b"><th className="py-1">Kode</th><th>Nama</th><th>Jenis</th><th>Lokasi</th><th>AI</th></tr></thead>
        <tbody>
          {assets.map((a) => (
            <tr key={a.id} className="border-b align-top">
              <td className="py-1">{a.code}</td><td>{a.name}</td><td>{label(t.assetType, a.asset_type)}</td>
              <td className="break-all">
                {isUrl(a.location) ? <a href={a.location} target="_blank" rel="noreferrer noopener" className="underline">{a.location}</a> : a.location} <CopyButton text={a.location} />
              </td>
              <td>{a.ai_generated ? <Badge tone="warn">AI: {a.disclosure_note}</Badge> : "-"}</td>
            </tr>
          ))}
          {assets.length === 0 && <tr><td colSpan={5} className="py-2 text-neutral-500">Belum ada aset.</td></tr>}
        </tbody>
      </table>
      {canWrite && (
        <details><summary className="cursor-pointer font-medium">Daftarkan aset</summary>
          <div className="mt-2 max-w-lg"><JsonForm url="/api/v1/assets" submit="Daftarkan" extra={{ content_id: contentId }} fields={fields} /></div>
        </details>
      )}
    </section>
  );
}
function Review({ contentId, canWrite }: { contentId: string; canWrite: boolean }) {
  const r = getRuntime().services.review.get(contentId);
  const note: Field[] = [{ name: "note", label: "Catatan", kind: "textarea", required: true }];
  return (
    <section className="grid gap-4 text-sm">
      {r.approval && <p>Disetujui oleh <strong>{r.approval.actor_name ?? "?"}</strong> pada {r.approval.at}.</p>}
      {r.open_revisions.length > 0 && (
        <div>
          <h2 className="font-semibold">Revisi terbuka</h2>
          <ul className="grid gap-1">
            {r.open_revisions.map((o) => (
              <li key={o.id} className="flex items-center gap-2 rounded border border-amber-300 p-2">
                <span>{o.note}</span>
                {canWrite && <ActionButton url={`/api/v1/content/${contentId}/review/revisions/complete`} body={{ request_id: o.id }} label="Tandai selesai" />}
              </li>
            ))}
          </ul>
        </div>
      )}
      {canWrite && r.status === "review" && (
        <div className="grid max-w-lg gap-4 md:grid-cols-2">
          <div><h2 className="mb-1 font-semibold">Tambah catatan</h2><JsonForm url={`/api/v1/content/${contentId}/review/notes`} submit="Simpan catatan" fields={note} /></div>
          <div><h2 className="mb-1 font-semibold">Minta revisi</h2><JsonForm url={`/api/v1/content/${contentId}/review/revisions`} submit="Minta revisi" fields={note} /></div>
        </div>
      )}
      <div>
        <h2 className="mb-1 font-semibold">Riwayat</h2>
        <ol className="grid gap-1">
          {r.events.map((e) => (
            <li key={e.id} className="rounded bg-neutral-50 p-2">
              <strong>{label(t.reviewKind, e.kind)}</strong> · {e.actor_name ?? "sistem"} · {e.at}
              {e.note && <p className="whitespace-pre-wrap">{e.note}</p>}
            </li>
          ))}
          {r.events.length === 0 && <li className="text-neutral-500">Belum ada riwayat review.</li>}
        </ol>
      </div>
    </section>
  );
}