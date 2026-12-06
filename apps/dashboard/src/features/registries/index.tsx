"use client";
import { useState, type ReactNode } from "react";
import type { Agent, Skill, Tool } from "@/model/runtime";
import { Async } from "@/ui/Async";
import { useDashboard } from "@/ui/DashboardContext";
import { Field, Json } from "@/ui/Field";
import { MockNotice } from "@/ui/MockNotice";
import { StatusBadge } from "@/ui/StatusBadge";
import { useAsync, type AsyncState } from "@/ui/useAsync";

interface Row { id: string; name: string; status: string; version?: string; provenance?: string }

function RegistryView<T extends Row>({
  title, what, state, detail, showVersion = false,
}: { title: string; what: string; state: AsyncState<T[]>; detail: (r: T) => ReactNode; showVersion?: boolean }) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <section aria-labelledby="h">
      <h1 id="h" className="mb-2 text-xl font-semibold">{title} <MockNotice records={state.data ?? []} /></h1>
      <Async state={state} what={what} isEmpty={(d) => d.length === 0}>
        {(rows) => {
          const chosen = rows.find((r) => r.id === sel);
          return (
            <div className="grid gap-4 md:grid-cols-2">
              <table className="w-full text-left text-sm">
                <thead><tr><th>Id</th><th>Name</th><th>Status</th>{showVersion && <th>Version</th>}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.id === sel ? "bg-gray-100" : ""}>
                      <td>
                        <button type="button" className="underline" aria-pressed={r.id === sel} onClick={() => setSel(r.id === sel ? null : r.id)}>{r.id}</button>
                      </td>
                      <td>{r.name}</td>
                      <td><StatusBadge status={r.status} /></td>
                      {showVersion && <td>{r.version}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div aria-live="polite">{chosen ? <dl data-testid="detail">{detail(chosen)}</dl> : <p className="text-sm text-gray-600">Select a row to see its detail.</p>}</div>
            </div>
          );
        }}
      </Async>
    </section>
  );
}

function Unavailable() {
  return <span className="text-gray-500">unavailable</span>;
}

export function AgentsView() {
  const { source } = useDashboard();
  const agents = useAsync(() => source.listAgents(), []);
  const tools = useAsync(() => source.listTools(), []);
  return (
    <RegistryView<Agent>
      title="Agents" what="agents" state={agents}
      detail={(a) => (
        <>
          <Field label="Description">{a.description}</Field>
          <Field label="Capabilities">{a.capabilities.length ? a.capabilities.join(", ") : "none listed"}</Field>
          <Field label="Allowed tools">
            {a.allowed_tool_ids.length === 0 ? "no tools allowed" : (
              <ul>{a.allowed_tool_ids.map((id) => {
                const t = tools.data?.find((x) => x.id === id);
                return <li key={id}>{id}{t ? ` (${t.name})` : tools.status === "error" ? <> <Unavailable /></> : ""}</li>;
              })}</ul>
            )}
          </Field>
          <Field label="Configuration ref">{a.configuration_ref}</Field>
        </>
      )}
    />
  );
}

export function SkillsView() {
  const { source } = useDashboard();
  const skills = useAsync(() => source.listSkills(), []);
  const agents = useAsync(() => source.listAgents(), []);
  return (
    <RegistryView<Skill>
      title="Skills" what="skills" state={skills} showVersion
      detail={(s) => (
        <>
          <Field label="Description">{s.description}</Field>
          <Field label="Version">{s.version}</Field>
          <Field label="Input schema"><Json value={s.input_schema} /></Field>
          <Field label="Output schema"><Json value={s.output_schema} /></Field>
          <Field label="Agents supporting this skill">
            {agents.data ? (agents.data.filter((a) => a.capabilities.includes(s.id)).map((a) => a.id).join(", ") || "none (by agent capability lists)") : <Unavailable />}
          </Field>
        </>
      )}
    />
  );
}

export function ToolsView() {
  const { source } = useDashboard();
  const tools = useAsync(() => source.listTools(), []);
  const agents = useAsync(() => source.listAgents(), []);
  return (
    <RegistryView<Tool>
      title="Tools" what="tools" state={tools}
      detail={(t) => (
        <>
          <Field label="Description">{t.description}</Field>
          <Field label="Input schema"><Json value={t.input_schema} /></Field>
          <Field label="Output schema"><Json value={t.output_schema} /></Field>
          <Field label="Permission policy ref">{t.permission_policy_ref}</Field>
          <Field label="Agents allowing this tool">
            {agents.data ? (agents.data.filter((a) => a.allowed_tool_ids.includes(t.id)).map((a) => a.id).join(", ") || "none") : <Unavailable />}
          </Field>
        </>
      )}
    />
  );
}