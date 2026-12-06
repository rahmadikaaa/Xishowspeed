import type { GraphDocument } from "@/model/graph";
import type { PlanDocument, ProgressRecord } from "@/model/plan";
import type { Agent, Execution, Health, Skill, Task, Tool, Workflow } from "@/model/runtime";
import type { GapId } from "./errors";

export interface ReadCapabilities {
  listTasks: boolean;
  listWorkflows: boolean;
  queryEvents: boolean;
  planData: boolean;
  creativeGraph: boolean;
  artifactRead: boolean;
}

/** Which Core gap explains each missing capability (requirements Â§9). */
export const CAPABILITY_GAP: Record<keyof ReadCapabilities, GapId> = {
  listTasks: "G-01",
  listWorkflows: "G-02",
  queryEvents: "G-03",
  planData: "G-05",
  creativeGraph: "G-06",
  artifactRead: "G-06",
};

/** Read-only data source. No method here mutates anything (FR-DB-INT-001, FR-DB-ACT-001). */
export interface ReadPort {
  readonly id: "runtime" | "mock";
  readonly capabilities: ReadCapabilities;
  health(): Promise<Health>;
  listAgents(): Promise<Agent[]>;
  listSkills(): Promise<Skill[]>;
  listTools(): Promise<Tool[]>;
  getTask(id: string): Promise<Task>;
  getTaskExecutions(taskId: string): Promise<Execution[]>;
  getWorkflow(id: string): Promise<Workflow>;
  getExecution(id: string): Promise<Execution>;
  // Optional methods exist only when the matching capability flag is true.
  listTasks?(): Promise<Task[]>;
  listWorkflows?(taskId?: string): Promise<Workflow[]>;
  /** Resolves to null when the source holds no plan. */
  getPlanDocument?(): Promise<PlanDocument | null>;
  getProgressRecords?(): Promise<ProgressRecord[]>;
  listCreativeGraphs?(): Promise<GraphDocument[]>;
  getArtifact?(id: string): Promise<unknown>;
}

