"use client";
import { useMemo, type ReactNode } from "react";
import { config } from "@/config";
import { createSource } from "@/data";
import { DashboardProvider } from "./DashboardContext";
import { Nav } from "./Nav";
import { SourceBanner } from "./SourceBanner";

export function AppShell({ children }: { children: ReactNode }) {
  const source = useMemo(() => createSource(config), []);
  return (
    <DashboardProvider source={source} pollIntervalMs={config.pollIntervalMs}>
      <div className="flex min-h-screen flex-col">
        <SourceBanner />
        <div className="flex flex-1">
          <Nav />
          <main className="flex-1 p-4">{children}</main>
        </div>
      </div>
    </DashboardProvider>
  );
}