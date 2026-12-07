import { useState } from 'react';

/**
 * The load the paper / party cards are about: the one picked, else the first.
 * A pick that no longer exists (the load was taken off the trip) falls back
 * to the first, so a card never shows a load that is gone.
 */
export default function useSelectedLoad(loads) {
  const [picked, setPicked] = useState(null);
  const list = loads || [];
  const selected = list.find((l) => l._id === picked) || list[0] || null;
  return [selected, setPicked];
}
