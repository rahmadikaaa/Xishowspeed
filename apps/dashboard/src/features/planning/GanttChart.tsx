"use client";
import { useState } from "react";
import { formatAxis, type Schedule, type ScheduleRow, type ScheduleWarning } from "@/logic/schedule";

const ROW_H = 30;
const LABEL_W = 280;
const ZOOMS = { compact: 14, wide: 34 } as const;
type Zoom = keyof typeof ZOOMS;

const basisText = (r: ScheduleRow) => (r.basis ?? "no estimate") + (r.rolledUp?.partial ? " (partial)" : "");

export function ScheduleWarnings({ warnings }: { warnings: ScheduleWarning[] }) {
  if (warnings.length === 0) return <p className="text-sm text-gray-700">No schedule warnings.</p>;
  return (
    <ul role="alert" data-testid="schedule-warnings" className="list-disc rounded border border-amber-500 bg-amber-50 p-3 pl-8 text-sm">
      {warnings.map((w) => <li key={w.type + w.ids.join()}><strong>{w.type.replace(/_/g, " ")}</strong>: {w.message} [{w.ids.join(", ")}]</li>)}
    </ul>
  );
}

function describe(r: ScheduleRow, s: Schedule) {
  const bar = r.planned ?? r.rolledUp;
  const parts = [`${r.item.title}`];
  if (bar) parts.push(`planned ${formatAxis(bar.start, s.anchor)} to ${formatAxis(bar.end, s.anchor)}, estimate basis ${basisText(r)}`);
  if (r.milestone !== undefined) parts.push(`milestone ${formatAxis(r.milestone, s.anchor)}`);
  if (r.actualIso) parts.push(`actual ${r.actualIso.start ?? "?"} to ${r.actualIso.end ?? "in progress"}`);
  return parts.join("; ");
}

/** Custom DOM/SVG Gantt chart (OD-DB-17 default, no library). Rows are keyboard buttons. */
export function GanttChart({ schedule, selectedId, onSelect, deps }: {
  schedule: Schedule;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  deps: { id: string; from_id: string; to_id: string }[];
}) {
  const [zoom, setZoom] = useState<Zoom>("compact");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const px = ZOOMS[zoom];
  const { domain, rows } = schedule;
  const visible: ScheduleRow[] = [];
  let hideBelow: number | null = null;
  for (const r of rows) {
    if (hideBelow !== null && r.depth > hideBelow) continue;
    hideBelow = null;
    visible.push(r);
    if (collapsed.has(r.item.id)) hideBelow = r.depth;
  }
  if (!domain) return <p className="text-sm">Nothing is scheduled.</p>;
  const min = Math.floor(domain.min) - 1;
  const max = Math.ceil(domain.max) + 1;
  const x = (v: number) => (v - min) * px;
  const width = (max - min) * px;
  const step = Math.max(1, Math.ceil((max - min) / (zoom === "wide" ? 12 : 20)));
  const ticks: number[] = [];
  for (let t = Math.ceil(min); t <= max; t += step) ticks.push(t);
  const rowIndex = new Map(visible.map((r, i) => [r.item.id, i]));
  const pred = new Set(deps.filter((d) => d.to_id === selectedId).map((d) => d.from_id));
  const succ = new Set(deps.filter((d) => d.from_id === selectedId).map((d) => d.to_id));
  const role = (id: string) => (id === selectedId ? "selected" : pred.has(id) ? "predecessor" : succ.has(id) ? "successor" : "");
  const barOf = (r?: ScheduleRow) => (r ? r.planned ?? r.rolledUp : undefined);
  const byId = new Map(rows.map((r) => [r.item.id, r]));
  const toggle = (id: string) => setCollapsed((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <div onKeyDown={(e) => e.key === "Escape" && onSelect(null)}>
      <div className="mb-2 flex items-center gap-2 text-sm">
        <span>Zoom:</span>
        {(Object.keys(ZOOMS) as Zoom[]).map((z) => (
          <button key={z} type="button" aria-pressed={zoom === z} className={`rounded border px-2 ${zoom === z ? "bg-gray-800 text-white" : ""}`} onClick={() => setZoom(z)}>{z}</button>
        ))}
        {selectedId && <button type="button" className="rounded border px-2" onClick={() => onSelect(null)}>Clear selection</button>}
        <span className="text-gray-600">Legend: solid bar = planned, hatched bar = actual, ◆ = milestone, ┃ = today (calendar anchor only)</span>
      </div>
      <div className="overflow-auto rounded border bg-white" data-testid="gantt" data-zoom={zoom}>
        <div className="flex" style={{ width: LABEL_W + width }}>
          <div style={{ width: LABEL_W }} className="shrink-0 border-r">
            <div style={{ height: ROW_H }} className="border-b px-2 text-xs font-semibold leading-[30px]">Item</div>
            {visible.map((r) => (
              <div key={r.item.id} style={{ height: ROW_H, paddingLeft: 8 + r.depth * 14 }} className="flex items-center gap-1 border-b text-sm" data-row={r.item.id} data-role={role(r.item.id) || undefined} data-lane={r.lane}>
                {r.item.kind === "operation" || r.item.kind === "phase" ? (
                  <button type="button" aria-expanded={!collapsed.has(r.item.id)} aria-label={`${collapsed.has(r.item.id) ? "Expand" : "Collapse"} ${r.item.title}`} onClick={() => toggle(r.item.id)} className="w-4 text-xs">
                    {collapsed.has(r.item.id) ? "▸" : "▾"}
                  </button>
                ) : <span className="w-4" />}
                <button type="button" aria-pressed={r.item.id === selectedId} aria-label={describe(r, schedule)} onClick={() => onSelect(r.item.id === selectedId ? null : r.item.id)} className={`truncate text-left ${r.item.id === selectedId ? "font-bold underline" : ""}`}>
                  {r.item.title}
                </button>
                {role(r.item.id) && role(r.item.id) !== "selected" && <span className="text-xs">{role(r.item.id) === "predecessor" ? "← predecessor" : "→ successor"}</span>}
                {r.warnings.length > 0 && <span className="text-xs text-red-800" title={r.warnings.map((w) => w.type).join(", ")}>⚠</span>}
              </div>
            ))}
          </div>
          <div className="relative" style={{ width }}>
            <div style={{ height: ROW_H }} className="relative border-b text-xs">
              {ticks.map((t) => <span key={t} className="absolute top-1" style={{ left: x(t) }}>{formatAxis(t, schedule.anchor)}</span>)}
            </div>
            {visible.map((r) => {
              const bar = barOf(r);
              return (
                <div key={r.item.id} style={{ height: ROW_H }} className="relative border-b" data-chart-row={r.item.id}>
                  {bar && (
                    <div title={describe(r, schedule)} data-bar="planned" data-bar-id={r.item.id} data-basis={r.basis ?? "none"} onClick={() => onSelect(r.item.id)}
                      className={`absolute top-1 h-3 rounded text-[9px] leading-3 text-white ${r.rolledUp ? "bg-slate-500" : "bg-blue-600"} ${bar.end < bar.start ? "outline outline-red-600" : ""}`}
                      style={{ left: x(Math.min(bar.start, bar.end)), width: Math.max(2, Math.abs(bar.end - bar.start) * px) }}>
                      <span className="px-1">{basisText(r)}</span>
                    </div>
                  )}
                  {r.actual && (
                    <div title={`actual ${r.actualIso?.start ?? "?"} to ${r.actualIso?.end ?? "in progress"}`} data-bar="actual" data-bar-id={r.item.id}
                      className="absolute top-[17px] h-2 rounded border border-green-800 bg-[repeating-linear-gradient(45deg,#86efac,#86efac_3px,#fff_3px,#fff_6px)]"
                      style={{ left: x(r.actual.start), width: Math.max(2, ((r.actual.end ?? schedule.today ?? r.actual.start) - r.actual.start) * px) }} />
                  )}
                  {r.milestone !== undefined && (
                    <span title={describe(r, schedule)} data-marker={r.item.id} className="absolute top-1 text-sm" style={{ left: x(r.milestone) - 6 }} onClick={() => onSelect(r.item.id)}>◆</span>
                  )}
                </div>
              );
            })}
            {schedule.today !== undefined && schedule.today >= min && schedule.today <= max && (
              <div data-testid="today-line" className="absolute top-0 bottom-0 border-l-2 border-red-600" style={{ left: x(schedule.today) }}><span className="bg-red-600 px-1 text-[10px] text-white">Today</span></div>
            )}
            <svg className="pointer-events-none absolute left-0 top-0" width={width} height={ROW_H * (visible.length + 1)} aria-hidden="true">
              <defs><marker id="gantt-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#374151" /></marker></defs>
              {deps.map((d) => {
                const a = rowIndex.get(d.from_id), b = rowIndex.get(d.to_id);
                const ba = barOf(byId.get(d.from_id)), bb = barOf(byId.get(d.to_id));
                if (a === undefined || b === undefined || !ba || !bb) return null;
                const x1 = x(Math.max(ba.start, ba.end)), y1 = (a + 1) * ROW_H + 10, x2 = x(Math.min(bb.start, bb.end)), y2 = (b + 1) * ROW_H + 10;
                const hot = d.from_id === selectedId || d.to_id === selectedId;
                return <path key={d.id} data-connector={d.id} data-hot={hot || undefined} d={`M${x1},${y1} H${x1 + 8} V${y2} H${x2}`} fill="none" stroke={hot ? "#b91c1c" : "#6b7280"} strokeWidth={hot ? 2 : 1} markerEnd="url(#gantt-arrow)" />;
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Text alternative: a table of every row (NFR-DB-005.3). */
export function ScheduleTable({ schedule }: { schedule: Schedule }) {
  const a = schedule.anchor;
  const f = (v?: number) => (v === undefined ? "unavailable" : formatAxis(v, a));
  return (
    <table className="w-full text-left text-sm" data-testid="schedule-table">
      <thead>
        <tr><th>Item</th><th>Kind</th><th>Planned start</th><th>Planned end</th><th>Estimate basis</th><th>Estimate</th><th>Actual start</th><th>Actual end</th><th>Actual / variance</th><th>Lane</th><th>Warnings</th></tr>
      </thead>
      <tbody>
        {schedule.rows.map((r) => {
          const bar = r.planned ?? r.rolledUp;
          return (
            <tr key={r.item.id}>
              <td style={{ paddingLeft: r.depth * 12 }}>{r.item.title}</td>
              <td>{r.item.kind}</td>
              <td>{r.milestone !== undefined ? `milestone ${f(r.milestone)}` : f(bar?.start)}</td>
              <td>{r.milestone !== undefined ? "" : f(bar?.end)}</td>
              <td>{r.milestone !== undefined ? "" : basisText(r)}</td>
              <td>{r.estimate ? `${r.estimate.value} ${r.estimate.unit}` : "no estimate"}{r.unitMismatch ? " (unit mismatch, not compared)" : ""}</td>
              <td>{r.actualIso?.start ?? "unavailable"}</td>
              <td>{r.actualIso?.end ?? (r.inProgress ? "in progress" : "unavailable")}</td>
              <td>
                {r.inProgress ? `in progress${r.elapsedDays !== undefined ? `, elapsed ${r.elapsedDays.toFixed(1)} d` : ""}` : r.actualDays !== undefined ? `${r.actualDays.toFixed(1)} d${r.varianceDays !== undefined ? `, variance ${r.varianceDays > 0 ? "+" : ""}${r.varianceDays.toFixed(1)} d` : ""}` : ""}
              </td>
              <td>{bar ? r.lane : ""}</td>
              <td>{r.warnings.map((w) => w.type).join(", ")}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}