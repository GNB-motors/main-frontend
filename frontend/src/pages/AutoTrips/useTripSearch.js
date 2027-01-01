import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { withParams } from './tripViews';

/**
 * The search box of the trip list. Typing stays quick, while the URL (and the
 * request it drives) changes only once the user pauses; ?search makes the result
 * a link that can be kept.
 */
export default function useTripSearch(params, setParams) {
  const search = params.get('search') || '';
  const [input, setInput] = useState(search);
  const pending = useRef(false);
  const settled = useDebouncedValue(input.trim(), 350);
  // History and incoming links own the input until the user types again.
  useEffect(() => {
    pending.current = false;
    setInput(search);
  }, [search]);
  useEffect(() => {
    if (!pending.current || settled !== input.trim() || settled === search) return;
    pending.current = false;
    setParams((current) => withParams(current, { search: settled }), { replace: true });
  }, [settled, input, search, setParams]);
  const edit = useCallback((value) => {
    pending.current = true;
    setInput(value);
  }, []);
  return { input, setInput: edit };
}
