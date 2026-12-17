import { describe, expect, it } from 'vitest';
import mapPillsShown from './mapPillsShown.js';

describe('mapPillsShown', () => {
  it('shows pills on the Live view at street zoom, truck picked or not', () => {
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'places', zoom: 15 }),
    ).toBe(true);
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'routes', zoom: 17 }),
    ).toBe(true);
  });

  it('keeps pills off the Live view when zoomed out, where they cluster over the trucks', () => {
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'places', zoom: 6 }),
    ).toBe(false);
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'places', zoom: 14 }),
    ).toBe(false);
    expect(
      mapPillsShown({ isPlacesView: false, isVehiclePlaces: false, placesTab: 'places' }),
    ).toBe(false);
  });

  it('shows pills on the Places tab at any zoom', () => {
    expect(
      mapPillsShown({ isPlacesView: true, isVehiclePlaces: false, placesTab: 'places', zoom: 6 }),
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
