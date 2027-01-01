import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Rewrites an old address to today's, keeping its dates, make and search. */
export default function useMileageRedirects({ ready, activeTab, old }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { completed, performance, checks, checkView, fillView } = old;

  // Old Bill checks links open the same filters inside Fills.
  useEffect(() => {
    if (!ready || !checks) return;
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'live');
    next.delete('view');
    if (fillView === 'stream') next.delete('subtab');
    else next.set('subtab', fillView);
    if (checkView === 'flagged') {
      next.set('fillStatus', 'flagged');
      next.set('fillFuel', 'DIESEL');
    }
    setSearchParams(next, { replace: true });
  }, [ready, checks, checkView, fillView, searchParams, setSearchParams]);

  // Links to completed cycles and to the old performance tab open under Mileage.
  useEffect(() => {
    if (!ready || (!completed && !performance) || activeTab !== 'mileage') return;
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'mileage');
    if (completed) {
      next.delete('subtab');
      next.set('view', 'completed');
    }
    setSearchParams(next, { replace: true });
  }, [ready, completed, performance, activeTab, searchParams, setSearchParams]);
}
