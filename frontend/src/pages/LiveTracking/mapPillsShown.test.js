import { describe, expect, it } from 'vitest';
import mapPillsShown from './mapPillsShown.js';

describe('mapPillsShown', () => {
  it('shows pills on the Live view, truck picked or not', () => {
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'places' }),
    ).toBe(true);
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'routes' }),
    ).toBe(true);
  });

  it('shows pills on the Places tab only', () => {
    expect(mapPillsShown({ isPlacesView: true, isVehiclePlaces: false, placesTab: 'places' })).toBe(
      true,
    );
    expect(mapPillsShown({ isPlacesView: true, isVehiclePlaces: false, placesTab: 'routes' })).toBe(
      false,
    );
  });

  it("keeps them off a single truck's own places", () => {
    expect(mapPillsShown({ isPlacesView: true, isVehiclePlaces: true, placesTab: 'places' })).toBe(
      false,
    );
  });
});
