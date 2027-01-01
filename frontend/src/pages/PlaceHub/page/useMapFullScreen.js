import { useCallback, useEffect, useState } from 'react';

const typing = (el) => Boolean(el?.closest?.('input, textarea, select, [contenteditable="true"]'));

/**
 * The map over the whole window: no menu, no list. Escape leaves it first,
 * before it closes whatever is open on the map. A dialog on top, or a field
 * being typed in, keeps Escape for itself.
 *
 * It fills the window with the page itself instead of the browser's own
 * full-screen mode: messages and dialogs are drawn outside the map and would be
 * invisible there.
 */
export default function useMapFullScreen({ enabled }) {
  const [wanted, setWanted] = useState(false);
  const fullScreen = wanted && enabled;
  const toggle = useCallback(() => setWanted((on) => !on), []);

  useEffect(() => {
    if (!enabled) setWanted(false);
  }, [enabled]);

  useEffect(() => {
    if (!fullScreen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || typing(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.stopImmediatePropagation();
      setWanted(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [fullScreen]);

  return { fullScreen, toggle };
}
