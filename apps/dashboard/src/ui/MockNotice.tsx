/** Shows "MOCK DATA" when any displayed record has provenance mock (FR-DB-NAV-002.2). */
export function MockNotice({ records }: { records: ({ provenance?: string } | undefined | null)[] }) {
  if (!records.some((r) => r?.provenance === "mock")) return null;
  return (
    <span className="rounded bg-amber-200 px-2 py-0.5 text-xs font-bold text-amber-900" data-testid="mock-notice">MOCK DATA</span>
  );
}