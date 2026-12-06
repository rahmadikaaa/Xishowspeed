"use client";
import type { ReactNode } from "react";
import type { AsyncState } from "./useAsync";
import { StateView } from "./StateView";

/** Renders the loading, error and empty states around `children(data)`. */
export function Async<T>({
  state, what, isEmpty, children,
}: { state: AsyncState<T>; what: string; isEmpty?: (d: T) => boolean; children: (d: T) => ReactNode }) {
  if (state.status === "error") return <StateView kind="error" error={state.error} />;
  if (state.data === undefined) return <StateView kind="loading" what={what} />;
  if (isEmpty?.(state.data)) return <StateView kind="empty" what={what} />;
  return <>{children(state.data)}</>;
}