import Link from "next/link";
import { Badge } from "@/components/Badge";
import { JsonForm } from "@/components/JsonForm";
import { id, label } from "@/i18n/id";
import { getRuntime } from "@/infra/runtime";
import { requireSession } from "@/lib/session";
export const dynamic = "force-dynamic";
const TYPES = ["debut_video", "video_clip", "short", "reel", "story", "post", "behind_the_scenes", "follow_up_video"];
export default async function ContentList() {
  const s = await requireSession();
  const items = getRuntime().services.content.list({ limit: 200, offset: 0 }).items;
  return (
    <main className="grid gap-4">
      <h1 className="text-xl font-semibold">Konten</h1>
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b"><th className="py-1">Kode</th><th>Judul</th><th>Jenis</th><th>Status</th><th>Platform</th></tr></thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id} className="border-b">
              <td className="py-1">{c.code}</td>
              <td><Link href={`/content/${c.id}`} className="underline">{c.title}</Link></td>
              <td>{c.content_type}</td>
              <td><Badge>{label(id.contentStatus, c.status)}</Badge></td>
              <td>{c.target_platform ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {s.can("content.write") && (
        <section className="max-w-lg">
          <h2 className="mb-2 font-semibold">Konten baru</h2>
          <JsonForm url="/api/v1/content" submit="Buat konten" fields={[
            { name: "title", label: "Judul", required: true },
            { name: "content_type", label: "Jenis", kind: "select", required: true, options: TYPES.map((v) => ({ value: v, label: v })) },
            { name: "description", label: "Deskripsi", kind: "textarea" },
          ]} />
        </section>
      )}
    </main>
  );
}