import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GanttChart, ScheduleTable, ScheduleWarnings } from "@/features/planning/GanttChart";
import { TimelineView } from "@/features/planning/TimelineView";
import { buildSchedule } from "@/logic/schedule";
import type { PlanDocument } from "@/model/plan";
import { dep, doc, est, item, rec, sched, task } from "./helpers/plan-builders";
import { renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

const NOW = new Date("2026-01-08T00:00:00Z");
const iso = (d: number) => `2026-01-${String(d).padStart(2, "0")}`;

// Relative plan: O > A(0-3), B(1-4, overlaps A), C(4-6); milestone M at 6; U unscheduled. A -> C.
const relItems = () => [
  item("O", "operation"),
  task("A", "O", { ...sched(0, 3), ...est(3) }),
  task("B", "O", { ...sched(1, 4), ...est(3, "calendar_day", "approved") }),
  task("C", "O", sched(4, 6)),
  item("M", "milestone", "O", { target: 6 }),
  task("U", "O"),
];
const relDeps = [dep("d1", "A", "C")];
const relDoc = () => doc(relItems(), relDeps);

function chart(d: PlanDocument = relDoc(), selectedId: string | null = null, onSelect: (id: string | null) => void = () => {}, records = [rec("A", "done", { evidence_refs: [{ entity_type: "execution", entity_id: "e" }] })]) {
  const s = buildSchedule(d, { records, now: NOW });
  return render(<GanttChart schedule={s} selectedId={selectedId} onSelect={onSelect} deps={d.dependencies} />);
}
const rowBtn = (title: string) => screen.getByRole("button", { name: new RegExp(`^${title}(;|$)`) });

describe("GanttChart (FR-DB-TLN-001)", () => {
  it("draws planned and actual bars separately on a calendar anchor", () => {
    const d = doc([item("O", "operation"), task("A", "O", { schedule: { start: iso(5), end: iso(9) } })], [], { kind: "calendar", start_date: iso(5) });
    const records = [rec("A", "done", { evidence_refs: [{ entity_type: "execution", entity_id: "e" }], actual: { start: `${iso(6)}T00:00:00Z`, end: `${iso(8)}T00:00:00Z` } })];
    const { container } = chart(d, null, () => {}, records);
    const planned = container.querySelectorAll('[data-bar="planned"][data-bar-id="A"]');
    const actual = container.querySelectorAll('[data-bar="actual"][data-bar-id="A"]');
    expect(planned).toHaveLength(1);
    expect(actual).toHaveLength(1);
    expect(planned[0]).not.toBe(actual[0]);
    expect(screen.getByTestId("today-line")).toBeInTheDocument();
  });

  it("labels each bar with its estimate basis and a no-estimate fallback", () => {
    const { container } = chart();
    const basis = (id: string) => container.querySelector(`[data-bar="planned"][data-bar-id="${id}"]`);
    expect(basis("A")).toHaveAttribute("data-basis", "proposed");
    expect(basis("A")).toHaveTextContent("proposed");
    expect(basis("B")).toHaveTextContent("approved");
    expect(basis("C")).toHaveTextContent("no estimate");
    expect(basis("O")).toHaveTextContent("rolled_up");
  });

  it("lists unscheduled items and keeps them off the chart", () => {
    const d = relDoc();
    const s = buildSchedule(d, { now: NOW });
    expect(s.unscheduled.map((i) => i.id)).toEqual(["U"]);
    const { container } = chart();
    expect(container.querySelector('[data-bar-id="U"]')).toBeNull();
  });

  it("draws milestone markers and dependency connectors", () => {
    const { container } = chart();
    expect(container.querySelector('[data-marker="M"]')).toHaveTextContent("◆");
    expect(container.querySelector('[data-connector="d1"]')).toBeInTheDocument();
  });

  it("never overlaps two bars in the same lane under one parent", () => {
    const d = relDoc();
    const s = buildSchedule(d, { now: NOW });
    const byLane = new Map<string, { start: number; end: number }[]>();
    for (const r of s.rows) {
      const b = r.planned ?? r.rolledUp;
      if (!b) continue;
      const k = `${r.item.parent_id ?? ""}|${r.lane}`;
      byLane.set(k, [...(byLane.get(k) ?? []), b]);
    }
    for (const bars of byLane.values()) {
      bars.sort((a, b) => a.start - b.start);
      bars.forEach((b, i) => i > 0 && expect(b.start).toBeGreaterThanOrEqual(bars[i - 1].end));
    }
    // A and B overlap, so they must sit in different lanes.
    const lane = (id: string) => s.rows.find((r) => r.item.id === id)!.lane;
    expect(lane("A")).not.toBe(lane("B"));
    chart();
    expect(document.querySelector('[data-row="A"]')).toHaveAttribute("data-lane", String(lane("A")));
  });

  it("highlights the selection, its neighbours and its connector, and Escape clears", async () => {
    const picks: (string | null)[] = [];
    const { container } = chart(relDoc(), "A", (id) => picks.push(id));
    expect(container.querySelector('[data-row="A"]')).toHaveAttribute("data-role", "selected");
    expect(container.querySelector('[data-row="C"]')).toHaveAttribute("data-role", "successor");
    expect(container.querySelector('[data-connector="d1"]')).toHaveAttribute("data-hot", "true");
    expect(rowBtn("A")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("→ successor")).toBeInTheDocument();
    rowBtn("A").focus();
    await userEvent.keyboard("{Escape}");
    expect(picks).toEqual([null]);
  });

  it("collapses and expands children of a container", async () => {
    const { container } = chart();
    expect(container.querySelector('[data-row="A"]')).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Collapse O" }));
    expect(container.querySelector('[data-row="A"]')).toBeNull();
    expect(container.querySelector('[data-chart-row="A"]')).toBeNull();
    expect(container.querySelector('[data-row="O"]')).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Expand O" }));
    expect(container.querySelector('[data-row="A"]')).toBeInTheDocument();
  });

  it("changes zoom and bar width", async () => {
    const { container } = chart();
    const w = () => (container.querySelector('[data-bar="planned"][data-bar-id="A"]') as HTMLElement).style.width;
    const before = w();
    expect(screen.getByTestId("gantt")).toHaveAttribute("data-zoom", "compact");
    await userEvent.click(screen.getByRole("button", { name: "wide" }));
    expect(screen.getByTestId("gantt")).toHaveAttribute("data-zoom", "wide");
    expect(w()).not.toBe(before);
  });

  it("labels a relative anchor as Day n and never as a date", () => {
    const { container } = chart();
    expect(screen.getAllByText(/^Day -?\d/).length).toBeGreaterThan(0);
    expect(rowBtn("A").getAttribute("aria-label")).toContain("Day 0 to Day 3");
    expect(container.querySelector('[data-testid="today-line"]')).toBeNull();
    expect(container.querySelector('[data-bar="actual"]')).toBeNull();
  });

  it("reaches every visible row by keyboard", async () => {
    const d = relDoc();
    chart(d);
    const user = userEvent.setup();
    const rows = Array.from(document.querySelectorAll("[data-row]")) as HTMLElement[];
    expect(rows).toHaveLength(d.items.length);
    const reached = new Set<string>();
    for (let i = 0; i < 60 && reached.size < rows.length; i++) {
      await user.tab();
      const row = document.activeElement?.closest("[data-row]");
      if (row) reached.add(row.getAttribute("data-row")!);
    }
    expect([...reached].sort()).toEqual(d.items.map((i) => i.id).sort());
  });

  it("selects a row with Enter", async () => {
    const picks: (string | null)[] = [];
    chart(relDoc(), null, (id) => picks.push(id));
    rowBtn("B").focus();
    await userEvent.keyboard("{Enter}");
    expect(picks).toEqual(["B"]);
  });

  it("says nothing is scheduled when no item has dates", () => {
    chart(doc([item("O", "operation"), task("U", "O")]));
    expect(screen.getByText("Nothing is scheduled.")).toBeInTheDocument();
  });
});

describe("ScheduleWarnings", () => {
  it("lists warnings without correcting the data", () => {
    const d = doc([item("O", "operation"), task("A", "O", sched(0, 5)), task("B", "O", sched(2, 6))], [dep("d1", "A", "B")]);
    const s = buildSchedule(d, { now: NOW });
    render(<ScheduleWarnings warnings={s.warnings} />);
    const list = screen.getByTestId("schedule-warnings");
    expect(within(list).getByText("successor before predecessor")).toBeInTheDocument();
    expect(list).toHaveTextContent("[A, B]");
  });

  it("shows an explicit empty state", () => {
    render(<ScheduleWarnings warnings={[]} />);
    expect(screen.getByText("No schedule warnings.")).toBeInTheDocument();
  });
});

describe("ScheduleTable (NFR-DB-005.3)", () => {
  it("has a row per item with basis, Day n values and unavailable markers", () => {
    render(<ScheduleTable schedule={buildSchedule(relDoc(), { now: NOW })} />);
    const table = screen.getByTestId("schedule-table");
    expect(within(table).getAllByRole("row")).toHaveLength(relItems().length + 1);
    const a = within(table).getByText("A").closest("tr")!;
    expect(a).toHaveTextContent("Day 0");
    expect(a).toHaveTextContent("proposed");
    expect(a).toHaveTextContent("unavailable");
    expect(within(table).getByText("M").closest("tr")).toHaveTextContent("milestone Day 6");
  });
});

describe("TimelineView (FR-DB-TLN-001..003)", () => {
  const source = (d: PlanDocument) =>
    stubSource({
      capabilities: { listTasks: false, listWorkflows: false, queryEvents: false, planData: true, creativeGraph: false, artifactRead: false },
      getPlanDocument: async () => d,
      getProgressRecords: async () => [],
    });

  it("shows the unscheduled list, warnings, and toggles the table alternative", async () => {
    renderWith(<TimelineView />, source(relDoc()));
    const list = await screen.findByTestId("unscheduled");
    expect(list).toHaveTextContent("U");
    expect(screen.getByText(/relative \(Day n\)/)).toBeInTheDocument();
    expect(screen.getByTestId("gantt")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show as table" }));
    expect(screen.getByTestId("schedule-table")).toBeInTheDocument();
    expect(screen.queryByTestId("gantt")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Show chart" }));
    expect(screen.getByTestId("gantt")).toBeInTheDocument();
  });

  it("selects a row through the view", async () => {
    renderWith(<TimelineView />, source(relDoc()));
    await screen.findByTestId("gantt");
    await userEvent.click(rowBtn("A"));
    expect(document.querySelector('[data-row="A"]')).toHaveAttribute("data-role", "selected");
    await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(document.querySelector('[data-row="A"]')).not.toHaveAttribute("data-role");
  });
});
