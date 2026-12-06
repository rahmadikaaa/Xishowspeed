import type { Reader } from "./validate";

export type Provenance = "runtime" | "mock";
export const PROVENANCES = ["runtime", "mock"] as const;

export interface Ref {
  entity_type: string;
  entity_id: string;
}

export function readRef(r: Reader): Ref {
  return { entity_type: r.str("entity_type"), entity_id: r.str("entity_id") };
}
