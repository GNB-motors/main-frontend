import { useEffect, useRef, useState } from 'react';
import { resolvePlace } from '../../services/PlaceService';
import { coordKeyFor } from './idlingSpotRows.js';

/**
 * Names for the spots the server did not name, looked up once per coordinate:
 * `{ [coordKey]: { label, sub } }`. A failed lookup keeps "Unnamed area".
 */
export default function useSpotNames(spots) {
  const [names, setNames] = useState({});
  const settledRef = useRef(new Set());

  useEffect(() => {
    const pending = new Map();
    for (const s of spots) {
      if (s.placeName || s.zoneNames?.[0]) continue;
      const key = coordKeyFor(s.lat, s.lng);
      if (!key || settledRef.current.has(key) || pending.has(key)) continue;
      pending.set(key, { key, lat: s.lat, lng: s.lng });
    }
    if (!pending.size) return undefined;
    let alive = true;
    Promise.all(
      [...pending.values()].map(({ key, lat, lng }) =>
        resolvePlace(lat, lng)
          .then((place) => {
            const label = place?.source === 'UNMAPPED' ? null : place?.label;
            return { key, value: label ? { label, sub: place?.sub || null } : null };
          })
          .catch(() => ({ key, value: null })),
      ),
    ).then((results) => {
      if (!alive) return;
      const found = results.filter((r) => r.value);
      results.forEach((r) => settledRef.current.add(r.key));
      if (found.length)
        setNames((prev) => ({
          ...prev,
          ...Object.fromEntries(found.map((r) => [r.key, r.value])),
        }));
    });
    return () => {
      alive = false;
    };
  }, [spots]);

  return names;
}
