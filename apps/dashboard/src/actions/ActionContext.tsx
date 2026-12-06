"use client";
import { createContext, useContext, type ReactNode } from "react";
import { noActions, type ActionName, type ActionPort } from "./action-port";

// The only module that touches ActionPort. M1 provides `noActions`, so every slot renders nothing (FR-DB-ACT-001).
const Ctx = createContext<ActionPort>(noActions);

export function ActionProvider({ port = noActions, children }: { port?: ActionPort; children: ReactNode }) {
  return <Ctx.Provider value={port}>{children}</Ctx.Provider>;
}

/** Renders a control only when the action capability is true. Views place slots where actions will live. */
export function ActionSlot({ action, label, params = {} }: { action: ActionName; label: string; params?: Record<string, unknown> }) {
  const port = useContext(Ctx);
  if (!port.capabilities[action]) return null;
  return (
    <button type="button" data-action={action} className="rounded border px-2 py-1 text-sm" onClick={() => void port.run(action, params)}>
      {label}
    </button>
  );
}