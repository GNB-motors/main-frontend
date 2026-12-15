import { describe, it, expect } from 'vitest';
import { clusterIdleEvents, idleCellKey } from './idleSpots.js';

describe('idleCellKey', () => {
  it('returns the same id clusterIdleEvents gives a spot', () => {
    const events = [
      { lat: 22.57, lng: 88.36, durationMin: 30, rupees: 20, legitimacy: 'excess' },
      { lat: 22.5701, lng: 88.3601, durationMin: 30, rupees: 20, legitimacy: 'excess' },
    ];
    const [spot] = clusterIdleEvents(events);
    expect(spot.id).toBe(idleCellKey(22.57, 88.36));
    // Both events fall in one ~250 m cell.
    expect(idleCellKey(events[0].lat, events[0].lng)).toBe(
      idleCellKey(events[1].lat, events[1].lng),
    );
    expect(spot.events).toBe(2);
  });

  it('is null for a missing coordinate', () => {
    expect(idleCellKey(undefined, 88.3)).toBeNull();
    expect(idleCellKey(22.5, null)).toBeNull();
  });
});
