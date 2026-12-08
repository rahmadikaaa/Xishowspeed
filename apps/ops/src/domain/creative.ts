import { DomainError } from "./errors";
export const CREATIVE_KINDS = ["script", "storyboard", "scene", "production_note", "reference"] as const;
export type CreativeKind = (typeof CREATIVE_KINDS)[number];
/** `approved` is set only by the owner's approve action. `reference` belongs to kind `reference` alone. */
export const EDITABLE_STATUSES = ["draft", "proposed"] as const;
export type CreativeStatus = "draft" | "proposed" | "approved" | "reference";
export interface CreativeShape { kind: CreativeKind; scene_no: number | null; status: CreativeStatus; url: string | null; body: string }
/** Rules that hold for a creative item whatever the route. Approved text being read-only is enforced separately. */
export function assertCreativeShape(s: CreativeShape): void {
  const bad = (m: string) => { throw new DomainError("VALIDATION_ERROR", m); };
  if ((s.kind === "scene") !== (s.scene_no !== null)) bad("A scene needs a scene number from 1 to 6, and other kinds must not have one.");
  if ((s.kind === "reference") !== (s.status === "reference")) bad("Only references have the reference status.");
  if (s.kind === "reference" && !s.url && !s.body.trim()) bad("A reference needs a URL or a text.");
}