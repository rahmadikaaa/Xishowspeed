"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { NODE_TYPES, parseWorkflowMarkdown, validateWorkflow, type NodeType, type WorkflowNode } from "@/domain/workflow";
import { ActionButton } from "./ActionButton";
const TYPE_LABEL: Record<NodeType, string> = { task: "Tugas", milestone: "Milestone", approval: "Persetujuan" };
const W = 160;
const H = 56;
export interface PlanRow { key: string; title: string; action: "create" | "exists"; task_code: string | null }
/**
 * Visual builder + Markdown import over one shared definition (name + nodes).
 * Saving stores the definition only; tasks are created by the separate, confirmed "Hasilkan tugas" action.
 */
export function WorkflowDesigner(p: { contentId: string; workflowId: string | null; initial: { name: string; nodes: WorkflowNode[] }; plan: PlanRow[]; canWrite: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(p.initial.name);
  const [nodes, setNodes] = useState<WorkflowNode[]>(p.initial.nodes);
  const [sel, setSel] = useState<string | null>(null);
  const [md, setMd] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof parseWorkflowMarkdown> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const dragging = useRef<{ key: string; dx: number; dy: number } | null>(null);
  const errors = validateWorkflow(nodes);
  const dirty = JSON.stringify([name, nodes]) !== JSON.stringify([p.initial.name, p.initial.nodes]);
  const node = nodes.find((n) => n.key === sel);
  const patch = (key: string, v: Partial<WorkflowNode>) => setNodes((l) => l.map((n) => (n.key === key ? { ...n, ...v } : n)));
  function add(type: NodeType) {
    let i = nodes.length + 1;
    while (nodes.some((n) => n.key === `n${i}`)) i++;
    const key = `n${i}`;
    setNodes([...nodes, { key, type, title: TYPE_LABEL[type], after: [], x: 20 + (nodes.length % 4) * 200, y: 20 + Math.floor(nodes.length / 4) * 90 }]);
    setSel(key);
  }
  function remove(key: string) {
    setNodes(nodes.filter((n) => n.key !== key).map((n) => ({ ...n, after: n.after.filter((a) => a !== key) })));
    setSel(null);
  }
  async function save() {
    setMsg(null);
    const res = await fetch("/api/v1/workflows", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content_id: p.contentId, name, nodes }) })
      .catch(() => null);
    const data = (await res?.json().catch(() => null)) as { id?: string; error?: { message?: string } } | null;
    if (!res?.ok || !data?.id) return setMsg(data?.error?.message ?? "Gagal menyimpan.");
    router.push(`/content/${p.contentId}?tab=alur&wf=${data.id}`);
    router.refresh();
  }
  const by = new Map(nodes.map((n) => [n.key, n]));
  const maxX = Math.max(600, ...nodes.map((n) => n.x + W + 40));
  const maxY = Math.max(300, ...nodes.map((n) => n.y + H + 40));
  return (
    <section className="grid gap-4 text-sm">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1"><span className="text-neutral-600">Nama alur kerja</span>
          <input value={name} onChange={(e) => setName(e.target.value)} disabled={!p.canWrite || !!p.workflowId} className="rounded border px-2 py-1" /></label>
        {p.canWrite && NODE_TYPES.map((t) => <button key={t} onClick={() => add(t)} className="rounded border px-2 py-1 hover:bg-neutral-100">+ {TYPE_LABEL[t]}</button>)}
        {p.canWrite && <button onClick={save} disabled={!name.trim() || errors.length > 0 || nodes.length === 0 || !dirty} className="rounded bg-neutral-900 px-3 py-1.5 text-white disabled:opacity-50">Simpan</button>}
      </div>
      {msg && <p role="alert" className="text-red-700">{msg}</p>}
      {errors.length > 0 && <ul role="alert" className="list-disc pl-5 text-red-700">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <div className="grid gap-3 md:grid-cols-[1fr_16rem]">
        <div className="h-[420px] overflow-auto rounded border bg-neutral-50" data-testid="wf-canvas">
          <div className="relative" style={{ width: maxX, height: maxY }}>
            <svg className="pointer-events-none absolute inset-0" width={maxX} height={maxY}>
              {nodes.flatMap((n) => n.after.filter((a) => by.has(a)).map((a) => {
                const s = by.get(a)!;
                return <line key={`${a}>${n.key}`} data-testid={`edge-${a}-${n.key}`} x1={s.x + W} y1={s.y + H / 2} x2={n.x} y2={n.y + H / 2} stroke="#525252" strokeWidth={2} />;
              }))}
            </svg>
            {nodes.map((n) => (
              <div key={n.key} data-testid={`node-${n.key}`} onClick={() => setSel(n.key)}
                onPointerDown={(e) => { if (!p.canWrite) return; e.currentTarget.setPointerCapture(e.pointerId); dragging.current = { key: n.key, dx: e.clientX - n.x, dy: e.clientY - n.y }; }}
                onPointerMove={(e) => { const d = dragging.current; if (d?.key === n.key) patch(n.key, { x: Math.max(0, Math.round(e.clientX - d.dx)), y: Math.max(0, Math.round(e.clientY - d.dy)) }); }}
                onPointerUp={() => { dragging.current = null; }}
                style={{ left: n.x, top: n.y, width: W, height: H, touchAction: "none" }}
                className={`absolute cursor-move select-none rounded border bg-white p-1 text-xs ${sel === n.key ? "ring-2 ring-blue-500" : ""} ${n.type === "milestone" ? "border-amber-500" : n.type === "approval" ? "border-green-600" : ""}`}>
                <span className="text-neutral-500">{TYPE_LABEL[n.type]}</span>
                <p className="truncate font-medium">{n.title}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded border p-2">
          {node ? (
            <div className="grid gap-2">
              <label className="grid gap-1">Judul
                <input value={node.title} disabled={!p.canWrite} onChange={(e) => patch(node.key, { title: e.target.value })} className="rounded border px-2 py-1" /></label>
              <label className="grid gap-1">Jenis
                <select value={node.type} disabled={!p.canWrite} onChange={(e) => patch(node.key, { type: e.target.value as NodeType })} className="rounded border px-2 py-1">
                  {NODE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></label>
              <fieldset className="grid gap-1"><legend>Dikerjakan setelah</legend>
                {nodes.filter((o) => o.key !== node.key).map((o) => (
                  <label key={o.key} className="flex items-center gap-2">
                    <input type="checkbox" disabled={!p.canWrite} checked={node.after.includes(o.key)}
                      onChange={(e) => patch(node.key, { after: e.target.checked ? [...node.after, o.key] : node.after.filter((a) => a !== o.key) })} />
                    {o.title} <span className="text-neutral-500">({o.key})</span>
                  </label>
                ))}
                {nodes.length < 2 && <span className="text-neutral-500">Tambahkan node lain untuk menyambung.</span>}
              </fieldset>
              {p.canWrite && <button onClick={() => remove(node.key)} className="w-fit rounded border border-red-400 px-2 py-1 text-red-700">Hapus node</button>}
            </div>
          ) : <p className="text-neutral-500">Pilih node untuk mengubahnya. Seret node untuk memindahkan. Tanpa ketergantungan = berjalan paralel.</p>}
        </div>
      </div>
      {p.workflowId && (
        <div>
          <h2 className="mb-1 font-semibold">Pratinjau pembuatan tugas</h2>
          <table className="w-full text-left" data-testid="wf-plan">
            <thead><tr className="border-b"><th className="py-1">Node</th><th>Hasil</th></tr></thead>
            <tbody>{p.plan.map((r) => (
              <tr key={r.key} className="border-b"><td className="py-1">{r.title}</td>
                <td>{r.action === "create" ? "Tugas baru dibuat" : `Sudah ada (${r.task_code}), tidak diubah`}</td></tr>
            ))}</tbody>
          </table>
          {p.canWrite && !dirty && p.plan.some((r) => r.action === "create") && (
            <div className="mt-2"><ActionButton url={`/api/v1/workflows/${p.workflowId}/generate`} body={{ confirm: true }} label="Hasilkan tugas"
              confirm={`Buat ${p.plan.filter((r) => r.action === "create").length} tugas baru? Tugas yang sudah ada tidak diubah atau dihapus.`} /></div>
          )}
          {dirty && <p className="mt-2 text-neutral-600">Simpan perubahan dulu sebelum menghasilkan tugas.</p>}
        </div>
      )}
      {p.canWrite && (
        <details><summary className="cursor-pointer font-medium">Impor dari Markdown</summary>
          <div className="mt-2 grid gap-2">
            <textarea value={md} onChange={(e) => { setMd(e.target.value); setPreview(null); }} rows={8} aria-label="Markdown" className="rounded border px-2 py-1 font-mono"
              placeholder={"# Nama alur\n- [task] Tulis naskah (id: naskah)\n- [approval] Setujui naskah (id: setuju; after: naskah)\n- [milestone] Siap rekam (after: setuju)"} />
            <input type="file" accept=".md,.markdown,text/markdown,text/plain" aria-label="Berkas Markdown"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setMd(await f.text()); setPreview(null); } }} />
            <button onClick={() => setPreview(parseWorkflowMarkdown(md))} disabled={!md.trim()} className="w-fit rounded border px-2 py-1 disabled:opacity-50">Pratinjau</button>
            {preview && (
              <div data-testid="md-preview" className="rounded border p-2">
                <p className="font-medium">{preview.name || "(tanpa nama)"} · {preview.nodes.length} node</p>
                <ul className="list-disc pl-5">{preview.nodes.map((n) => <li key={n.key}>[{TYPE_LABEL[n.type]}] {n.title} ({n.key}){n.after.length ? ` setelah ${n.after.join(", ")}` : ""}</li>)}</ul>
                {validateWorkflow(preview.nodes).map((e) => <p key={e} className="text-red-700">{e}</p>)}
                <button disabled={preview.nodes.length === 0 || validateWorkflow(preview.nodes).length > 0}
                  onClick={() => { setNodes(preview.nodes); if (preview.name && !p.workflowId) setName(preview.name); setSel(null); setPreview(null); setMsg("Diimpor ke builder. Klik Simpan untuk menyimpan."); }}
                  className="mt-2 rounded bg-neutral-900 px-3 py-1.5 text-white disabled:opacity-50">Impor ke builder</button>
              </div>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
