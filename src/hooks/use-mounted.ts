
import * as React from "react";

/**
 * Hydration-safe `mounted` flag.
 *
 * Returns `false` during SSR and the first client render, then `true` once the
 * component is mounted on the client. Needed anywhere the UI depends on
 * client-only state (e.g. values read from localStorage) so that the server
 * HTML matches the first client render.
 *
 * Implemented with `useSyncExternalStore` instead of the older
 * `useEffect(() => setMounted(true), [])` pattern, which causes a cascading
 * re-render (flagged by the `react-hooks/set-state-in-effect` lint rule).
 */
const emptySubscribe = () => () => {};

export function useMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true, // client snapshot
    () => false // server snapshot
  );
}
