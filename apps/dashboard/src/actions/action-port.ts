// Reserved seam for Core-mutating calls (FR-DB-ACT-001). Only this folder may import it.

export interface ActionCapabilities {
  createTask: boolean;
  createPlan: boolean;
  approvePlan: boolean;
  rejectPlan: boolean;
  executeWorkflow: boolean;
  cancelExecution: boolean;
}
export type ActionName = keyof ActionCapabilities;
export interface ActionResult {
  ok: boolean;
  message?: string;
}

/**
 * Reserved seam for Core-mutating calls (FR-DB-ACT-001). M1 has no implementation:
 * `noActions` reports every capability false, so no action control renders.
 * Only the `actions/` module may import this interface.
 */
export interface ActionPort {
  readonly capabilities: ActionCapabilities;
  run(action: ActionName, params: Record<string, unknown>): Promise<ActionResult>;
}

export const ALL_ACTIONS_OFF: ActionCapabilities = {
  createTask: false,
  createPlan: false,
  approvePlan: false,
  rejectPlan: false,
  executeWorkflow: false,
  cancelExecution: false,
};

export const noActions: ActionPort = {
  capabilities: ALL_ACTIONS_OFF,
  run: async () => ({ ok: false, message: "No action is available in M1." }),
};

