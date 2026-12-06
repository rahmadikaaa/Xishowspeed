import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// next/navigation needs the App Router at runtime. Tests set the path with `setPathname`.
const nav = vi.hoisted(() => ({ pathname: "/", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.push, back: vi.fn() }),
}));
(globalThis as Record<string, unknown>).__nav = nav;

afterEach(() => {
  cleanup();
  nav.pathname = "/";
  nav.push.mockClear();
});