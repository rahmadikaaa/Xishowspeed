import { Badge } from "@/components/Badge";
import { getRuntime } from "@/infra/runtime";
export const dynamic = "force-dynamic";
export default function Team() {
  const r = getRuntime().services.team.responsibility();
  return (
    <main className="grid gap-4">
      <h1 className="text-xl font-semibold">Tim</h1>
      <p className="text-sm text-neutral-600">Peran berstatus &quot;usulan&quot; belum menjadi komitmen. Hanya peran terkonfirmasi yang dapat menerima tugas.</p>
      <ul className="grid gap-2">
        {r.members.filter((m) => m.active).map((m) => (
          <li key={m.id} className="rounded border p-3 text-sm">
            <p className="font-medium">{m.display_name}</p>
            <p className="flex flex-wrap gap-2">
              {m.roles.length === 0 && <span className="text-neutral-500">Belum ada peran</span>}
              {m.roles.map((x) => <Badge key={x.assignment_id} tone={x.proposed ? "warn" : "good"}>{x.role_name} · {x.proposed ? "usulan" : "terkonfirmasi"}</Badge>)}
            </p>
            <p className="text-neutral-600">Tugas terbuka: {m.open_tasks.length}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm">Tugas tanpa penanggung jawab terkonfirmasi: {r.unowned_tasks.length}</p>
    </main>
  );
}