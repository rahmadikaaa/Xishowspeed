// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GanttChart } from "@/components/GanttChart";
import { JsonForm } from "@/components/JsonForm";
import { KanbanBoard } from "@/components/KanbanBoard";
import { buildTimeline, durationDays, type TimelineTask } from "@/domain/task";
import type { TaskView } from "@/services/task";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: vi.fn() }) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); refresh.mockClear(); });

const base = { description: "", assignee_member_id: null, priority: "medium", blocked_reason: null, completed_at: null, template_key: null,
  row_version: 1, created_by: null, created_at: "x", updated_at: "x", content_id: "c", duration_days: null, depends_on: [], is_milestone: false };
const task = (o: Partial<TaskView> & Pick<TaskView, "id" | "code" | "title" | "status">): TaskView =>
  ({ ...base, start_date: null, due_date: null, ...o }) as TaskView;
const tl = (o: Partial<TimelineTask> & Pick<TimelineTask, "id" | "code">): TimelineTask =>
  ({ title: o.code, status: "todo", start_date: null, due_date: null, is_milestone: false, depends_on: [], ...o });

describe("timeline data", () => {
  it("computes inclusive duration, with one date counting as one day", () => {
    expect(durationDays("2030-02-01", "2030-02-03")).toBe(3);
    expect(durationDays(null, "2030-02-03")).toBe(1);
    expect(durationDays(null, null)).toBeNull();
  });
  it("lays out parallel tasks on a shared axis, a milestone, and unscheduled tasks", () => {
    const r = buildTimeline([
      tl({ id: "a", code: "TK-1", start_date: "2030-01-01", due_date: "2030-01-05" }),
      tl({ id: "b", code: "TK-2", start_date: "2030-01-01", due_date: "2030-01-03" }),
      tl({ id: "m", code: "TK-3", due_date: "2030-01-10", is_milestone: true, depends_on: ["a"] }),
      tl({ id: "u", code: "TK-4" }),
    ]);
    expect(r).toMatchObject({ start: "2030-01-01", end: "2030-01-10", days: 10 });
    const by = Object.fromEntries(r.rows.map((x) => [x.code, x]));
    expect(by["TK-1"]).toMatchObject({ offset_pct: 0, width_pct: 50 });
    expect(by["TK-2"]).toMatchObject({ offset_pct: 0, width_pct: 30 }); // starts together with TK-1: parallel
    expect(by["TK-3"]).toMatchObject({ offset_pct: 90, width_pct: 10 });
    expect(r.unscheduled.map((t) => t.code)).toEqual(["TK-4"]);
    expect(buildTimeline([]).rows).toEqual([]);
  });
});

describe("Gantt view", () => {
  it("renders a row per scheduled task with dependencies, and a hint when nothing is scheduled", () => {
    const { rerender } = render(<GanttChart tasks={[
      tl({ id: "a", code: "TK-1", start_date: "2030-01-01", due_date: "2030-01-05" }),
      tl({ id: "m", code: "TK-2", due_date: "2030-01-10", is_milestone: true, depends_on: ["a"] }),
    ]} />);
    expect(screen.getByTestId("gantt-row-TK-1")).toBeInTheDocument();
    expect(screen.getByTestId("gantt-row-TK-2")).toHaveTextContent("setelah TK-1");
    rerender(<GanttChart tasks={[tl({ id: "u", code: "TK-9" })]} />);
    expect(screen.getByText(/Belum ada tugas dengan tanggal/)).toBeInTheDocument();
    expect(screen.getByText(/Belum dijadwalkan: TK-9/)).toBeInTheDocument();
  });
});

describe("Kanban view", () => {
  it("shows five Indonesian columns with tasks in their status column and the blocked reason", () => {
    render(<KanbanBoard members={{ m1: "Dika" }} canWrite tasks={[
      task({ id: "1", code: "TK-1", title: "Edit video", status: "todo" }),
      task({ id: "2", code: "TK-2", title: "Musik", status: "blocked", blocked_reason: "Lisensi", assignee_member_id: "m1" }),
    ]} />);
    expect(screen.getAllByRole("region")).toHaveLength(5);
    expect(screen.getByRole("region", { name: "Akan dikerjakan" })).toHaveTextContent("Edit video");
    const blocked = screen.getByRole("region", { name: "Terhambat" });
    expect(blocked).toHaveTextContent("Terhambat: Lisensi");
    expect(blocked).toHaveTextContent("Dika");
  });
  it("disables status changes without write permission", () => {
    render(<KanbanBoard members={{}} canWrite={false} tasks={[task({ id: "1", code: "TK-1", title: "A", status: "todo" })]} />);
    expect(screen.getByLabelText("Status tugas")).toBeDisabled();
  });
});

describe("JsonForm", () => {
  const fields = [{ name: "title", label: "Judul", required: true }, { name: "note", label: "Catatan", nullable: true }] as const;
  it("sends JSON to the API, refreshes on success, and shows the server error otherwise", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("{}", { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Tidak boleh." } }), { status: 403 }));
    render(<JsonForm url="/api/v1/tasks" fields={fields} submit="Kirim" extra={{ content_id: "c1" }} />);
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: " Naskah " } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/v1/tasks");
    expect(JSON.parse(init!.body as string)).toEqual({ content_id: "c1", title: "Naskah", note: null });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Tidak boleh.");
  });
});
