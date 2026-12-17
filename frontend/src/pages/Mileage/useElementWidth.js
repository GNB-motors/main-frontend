import { useCallback, useEffect, useState } from 'react';

/**
 * The rendered width of an element, kept current as it resizes, so an SVG can
 * draw one unit per pixel and keep its text at design size. Falls back to
 * `initial` where ResizeObserver does not exist (tests, old browsers).
 */
export default function useElementWidth(initial) {
  const [node, setNode] = useState(null);
  const [width, setWidth] = useState(initial);
  const ref = useCallback((el) => setNode(el), []);
  useEffect(() => {
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [ref, width];
}
