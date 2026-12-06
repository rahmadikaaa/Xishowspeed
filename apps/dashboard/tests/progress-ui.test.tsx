import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createHttpAdapter } from "@/data/http-adapter";
import { Checklist, ProgressTree } from "@/features/planning/components";
import { PlanView } from "@/features/planning/PlanView";
import { computeProgress } from "@/logic/plan";
import { doc, est, item, rec, task, verified } from "./helpers/plan-builders";
import { BASE, fakeFetch } from "./helpers/fake-core";
import { renderWith } from "./helpers/render";
import { stubSource } from "./helpers/stub-source";

const plan = doc([
  item("op", "operation"), item("ph", "phase", "op"),
  task("t1", "ph", est(2, "working_day", "approved")),
  task("t2", "ph"),
  task("t3", "ph", { requirement_refs: [] }),
]);
const records = [verified("t1"), rec("t2", "in_progress", { estimated_percent: 50 })];
const evidence = new Map();

describe("FR-DB-PRG-001/002 progress tree", () => {
  it("FR-DB-PRG-002.4 shows estimated and verified with distinct labels and no combined percentage", () => {
    render(<ProgressTree doc={plan} progress={computeProgress(plan, records)} />);
    const t2 = within(screen.getByTestId("pair-t2"));
    expect(t2.getByText("Estimated (declared):")).toBeInTheDocument();
    expect(t2.getByText("Verified (evidenced):")).toBeInTheDocument();
    expect(t2.getByTestId("estimated")).toHaveTextContent("50%");
    expect(t2.getByTestId("verified")).toHaveTextContent("not verified");
    const op = within(screen.getByTestId("pair-op"));
    expect(op.getByTestId("verified")).toHaveTextContent("1 of 3 tasks");
    // Only the declared estimate is a percentage; verified never is, and no "overall" figure exists.
    expect(screen.getAllByTestId("verified").every((e) => !e.textContent!.includes("%"))).toBe(true);
    expect(screen.getByTestId("progress-tree").textContent).not.toMatch(/overall|combined|total progress/i);
  });

  it("FR-DB-PRG-001 shows 'unknown' for an absent estimate, never 0%", () => {
    render(<ProgressTree doc={plan} progress={computeProgress(plan, records)} />);
    const t1 = within(screen.getByTestId("pair-t3"));
    expect(t1.getByTestId("estimated")).toHaveTextContent("unknown");
    expect(within(screen.getByTestId("pair-op")).getByTestId("estimated")).toHaveTextContent("unknown");
    expect(screen.getByTestId("progress-tree").textContent).not.toMatch(/\b0%/);
  });

  it("FR-DB-PLN-002 every shown estimate carries its basis; absent says 'no estimate'", () => {
    render(<ProgressTree doc={plan} progress={computeProgress(plan, records)} />);
    const text = screen.getByTestId("progress-tree").textContent!;
    expect(text).toContain("Estimate: 2 working_day (approved)");
    expect(text).toContain("Estimate: no estimate");
  });
});

describe("FR-DB-PLN-002 / TSK-003 checklist", () => {
  it("FR-DB-TSK-003 every row shows requirement refs (or 'untraced') and the estimate basis", () => {
    render(<Checklist doc={plan} records={records} evidence={evidence} />);
    const rows = within(screen.getByTestId("checklist")).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("FR-X-1");
    expect(rows[0]).toHaveTextContent("2 working_day (approved)");
    expect(rows[1]).toHaveTextContent("FR-X-1");
    expect(rows[1]).toHaveTextContent("no estimate");
    expect(rows[2]).toHaveTextContent("untraced");
    expect(rows[2]).toHaveTextContent("unknown");
  });
});

describe("PlanView on sources", () => {
  it("shows 'No plan data' on the runtime adapter, with no substituted mock data", () => {
    const runtime = createHttpAdapter({ baseUrl: BASE, fetchFn: fakeFetch([], {}) });
    expect(runtime.capabilities.planData).toBe(false);
    renderWith(<PlanView />, runtime);
    expect(screen.getByTestId("no-plan-data")).toHaveTextContent("No plan data.");
    expect(screen.queryByTestId("progress-tree")).toBeNull();
    expect(screen.queryByTestId("checklist")).toBeNull();
  });

  it("renders tree and checklist when the source has plan data", async () => {
    const base = stubSource();
    renderWith(<PlanView />, stubSource({
      capabilities: { ...base.capabilities, planData: true },
      getPlanDocument: async () => plan,
      getProgressRecords: async () => records,
    }));
    expect(await screen.findByTestId("pair-op")).toBeInTheDocument();
    expect(screen.getByTestId("checklist")).toBeInTheDocument();
  });
});
