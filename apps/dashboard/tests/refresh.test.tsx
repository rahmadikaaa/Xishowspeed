import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubSource } from "./helpers/stub-source";
import { renderWith } from "./helpers/render";
import { SourceBanner } from "@/ui/SourceBanner";
import { useAsync } from "@/ui/useAsync";
import { Async } from "@/ui/Async";
import { useDashboard } from "@/ui/DashboardContext";

function Probe({ source }: { source: ReturnType<typeof stubSource> }) {
  const s = useAsync(() => source.health(), []);
  return <Async state={s} what="health">{(h) => <p>{h.status}</p>}</Async>;
}

describe("FR-DB-INT-003 refresh and polling", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("FR-DB-INT-003.2 polls at the configured interval", async () => {
    const health = vi.fn(async () => ({ status: "ok", service: "s", version: "1" }));
    const source = stubSource({ health });
    renderWith(<Probe source={source} />, source, 1000);
    await act(async () => {});
    expect(health).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 3; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(health).toHaveBeenCalledTimes(4);
  });
  it("FR-DB-INT-003.2 an interval of zero disables polling", async () => {
    const health = vi.fn(async () => ({ status: "ok", service: "s", version: "1" }));
    const source = stubSource({ health });
    renderWith(<Probe source={source} />, source, 0);
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(health).toHaveBeenCalledTimes(1);
  });
  it("FR-DB-INT-003.1 manual refresh re-requests data and last refresh time updates", async () => {
    vi.setSystemTime(new Date("2026-03-01T10:00:00Z"));
    const health = vi.fn(async () => ({ status: "ok", service: "s", version: "1" }));
    const source = stubSource({ health });
    renderWith(<><SourceBanner /><Probe source={source} /></>, source);
    expect(screen.getByTestId("last-refresh")).toHaveTextContent("never");
    await act(async () => {});
    expect(screen.getByTestId("last-refresh")).toHaveTextContent("2026-03-01T10:00:00.000Z");
    vi.setSystemTime(new Date("2026-03-01T10:05:00Z"));
    await act(async () => { screen.getByRole("button", { name: "Refresh" }).click(); });
    expect(health).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("last-refresh")).toHaveTextContent("2026-03-01T10:05:00.000Z");
  });
  it("a failed refresh does not move the last refresh time", async () => {
    vi.setSystemTime(new Date("2026-03-01T10:00:00Z"));
    let fail = false;
    const source = stubSource({ health: async () => { if (fail) throw new Error("x"); return { status: "ok", service: "s", version: "1" }; } });
    function Btn() { const d = useDashboard(); return <button onClick={d.refresh}>go</button>; }
    renderWith(<><SourceBanner /><Probe source={source} /><Btn /></>, source);
    await act(async () => {});
    fail = true;
    vi.setSystemTime(new Date("2026-03-01T11:00:00Z"));
    await act(async () => { screen.getByText("go").click(); });
    expect(screen.getByTestId("last-refresh")).toHaveTextContent("10:00:00");
  });
});