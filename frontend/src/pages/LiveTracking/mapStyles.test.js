import { describe, it, expect } from 'vitest';
import { LIGHT_MAP_STYLE, DARK_MAP_STYLE } from './mapStyles';

/**
 * The owner's complaint was that our map looked empty next to Google Maps.
 * The cause was a rule that hid every `poi` label. These tests stop that
 * coming back by accident.
 */
describe('map styles', () => {
  it('LIGHT_MAP_STYLE is Google’s own map, unstyled', () => {
    expect(LIGHT_MAP_STYLE).toEqual([]);
  });

  it('DARK_MAP_STYLE does not hide every poi label', () => {
    const hidesAllPois = DARK_MAP_STYLE.some(
      (rule) => rule.featureType === 'poi' && rule.stylers?.some((s) => s.visibility === 'off'),
    );
    expect(hidesAllPois).toBe(false);
  });

  it('DARK_MAP_STYLE keeps the labels a driver needs', () => {
    const types = DARK_MAP_STYLE.map((rule) => rule.featureType);
    expect(types).toContain('poi.medical');
    expect(types).toContain('poi.school');
    expect(types).toContain('poi.government');
  });
});
