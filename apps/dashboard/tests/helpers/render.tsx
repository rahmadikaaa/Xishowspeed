import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import type { ReadPort } from "@/data/ports";
import { createMockAdapter } from "@/data/mock-adapter";
import { DashboardProvider } from "@/ui/DashboardContext";

export const nav = (globalThis as unknown as { __nav: { pathname: string; push: ReturnType<typeof import("vitest").vi.fn> } }).__nav;

export function renderWith(ui: ReactElement, source: ReadPort = createMockAdapter(), pollIntervalMs = 0) {
  return render(<DashboardProvider source={source} pollIntervalMs={pollIntervalMs}>{ui}</DashboardProvider>);
}