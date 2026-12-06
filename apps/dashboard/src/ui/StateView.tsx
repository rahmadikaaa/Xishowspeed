import type { ReactNode } from "react";
import { AdapterError, type GapId } from "@/data/errors";

// Every untrusted string below is rendered as a React text child, never as HTML (NFR-DB-006.2).

export function ErrorDetail({ error }: { error: unknown }) {
  if (error instanceof AdapterError) {
    const api = error.details.api;
    return (
      <div role="alert" className="rounded border border-red-400 bg-red-50 p-3 text-sm text-red-900">
        <p className="font-semibold">{error.kind === "network" ? "Core not reachable" : "Error"}</p>
        {api ? (
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2">
            <dt>Code</dt><dd data-testid="error-code">{api.code}</dd>
            <dt>Message</dt><dd data-testid="error-message">{api.message}</dd>
            <dt>Correlation id</dt><dd data-testid="error-correlation">{api.correlation_id || "unavailable"}</dd>
          </dl>
        ) : (
          <p data-testid="error-message">{error.message}</p>
        )}
        {error.details.issues && error.details.issues.length > 0 && (
          <ul className="mt-1 list-disc pl-5">
            {error.details.issues.map((i) => <li key={i}>{i}</li>)}
          </ul>
        )}
      </div>
    );
  }
  return <div role="alert" className="rounded border border-red-400 bg-red-50 p-3 text-sm text-red-900">Unexpected error while loading this view.</div>;
}

type Props =
  | { kind: "loading"; what?: string }
  | { kind: "empty"; what: string }
  | { kind: "error"; error: unknown }
  | { kind: "unavailable"; what: string; gap: GapId; note?: string };

/** Loading, empty, error and unavailable states (FR-DB-NAV-003). */
export function StateView(p: Props): ReactNode {
  if (p.kind === "loading") return <p role="status" className="text-sm text-gray-600">Loading{p.what ? ` ${p.what}` : ""}…</p>;
  if (p.kind === "empty") return <p className="text-sm text-gray-700">No {p.what} found.</p>;
  if (p.kind === "error") return <ErrorDetail error={p.error} />;
  return (
    <p className="rounded border border-dashed p-3 text-sm text-gray-700" data-testid="unavailable">
      {p.what} not available from the current source ({p.gap}).{p.note ? ` ${p.note}` : ""}
    </p>
  );
}