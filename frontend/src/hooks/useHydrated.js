import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False while React renders on the server or hydrates server HTML, true from
 * the first client render after that (and at once on a plain client mount).
 * Use it to keep browser-only UI out of the prerendered markup without a
 * hydration mismatch.
 */
export default function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
