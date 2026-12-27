import { useEffect, useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { withParams } from './tripViews';

/**
 * The search box of the trip list. Typing stays quick, while the URL (and the
 * request it drives) changes only once the user pauses; ?search makes the result
 * a link that can be kept.
 */
export default function useTripSearch(params, setParams) {
  const [input, setInput] = useState(params.get('search') || '');
  const settled = useDebouncedValue(input.trim(), 350);
  useEffect(() => {
    if (settled === (params.get('search') || '')) return;
    setParams(withParams(params, { search: settled }), { replace: true });
  }, [settled, params, setParams]);
  return { input, setInput };
}
