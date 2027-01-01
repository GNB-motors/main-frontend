import { useDeferredValue, useEffect, useState } from 'react';

const WAIT_MS = 300;

/** The search box's text as the lists should use it: after a pause in typing. */
export default function useHubSearch(search) {
  const [debounced, setDebounced] = useState(search);
  useEffect(() => {
    if (!search) {
      setDebounced('');
      return undefined;
    }
    const id = setTimeout(() => setDebounced(search), WAIT_MS);
    return () => clearTimeout(id);
  }, [search]);
  // Clearing search (e.g. clicking a KPI card) takes effect immediately without a stale request.
  const settled = search ? debounced : '';
  return { settled, deferred: useDeferredValue(settled) };
}
