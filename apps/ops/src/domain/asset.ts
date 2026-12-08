import { DomainError } from "./errors";
export const ASSET_TYPES = ["image", "video", "audio", "ai_visual", "document", "external_reference"] as const;
export type AssetType = (typeof ASSET_TYPES)[number];
/** AI-generated assets (and every `ai_visual`) need a disclosure note. */
export function assertAssetShape(a: { asset_type: AssetType; ai_generated: boolean; disclosure_note: string | null }): void {
  if (a.asset_type === "ai_visual" && !a.ai_generated) throw new DomainError("VALIDATION_ERROR", "An AI visual must be marked AI-generated.");
  if (a.ai_generated && !a.disclosure_note?.trim()) throw new DomainError("VALIDATION_ERROR", "AI-generated assets need a disclosure note.");
}