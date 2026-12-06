import type { ReactNode } from "react";
import { AppShell } from "@/ui/AppShell";
import "./globals.css";

export const metadata = { title: "Agent Harness Dashboard" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}