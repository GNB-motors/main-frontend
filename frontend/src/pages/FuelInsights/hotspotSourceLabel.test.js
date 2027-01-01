import { describe, it, expect } from 'vitest';
import hotspotSourceLabel from './hotspotSourceLabel.js';

describe('hotspotSourceLabel', () => {
  it('names each provenance, never a telematics provider', () => {
    expect(hotspotSourceLabel('network')).toBe('Several fleets');
    expect(hotspotSourceLabel('own-manual')).toBe('Your team');
    expect(hotspotSourceLabel('own-learned')).toBe('Your fleet');
  });

  it('shows a dash when the provenance is unknown', () => {
    expect(hotspotSourceLabel('unknown')).toBe('—');
    expect(hotspotSourceLabel(undefined)).toBe('—');
  });
});
