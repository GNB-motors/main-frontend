import { describe, it, expect } from 'vitest';
import {
  findItem,
  itemFromPlace,
  listsContaining,
  listColor,
  pinName,
  sameSpot,
  savedPins,
} from './placeListsModel.js';

const site = {
  id: 'site:s1',
  sourceId: 's1',
  source: 'site',
  status: 'CONFIRMED',
  name: 'Kolaghat Plant',
  type: 'PLANT',
  lat: 22.5,
  lng: 88.3,
};

const landmark = {
  id: 'poi:p1',
  sourceId: 'p1',
  source: 'landmark',
  name: 'Kolkata Dhaba',
  type: 'DHABA',
  lat: 22.6,
  lng: 88.4,
};

const list = {
  id: 'l1',
  name: 'Favourites',
  color: '#3b82f6',
  items: [
    { id: 'i1', name: 'Kolaghat Plant', lat: 22.5, lng: 88.3, category: 'PLANT', source: 'SITE', sourceId: 's1' },
  ],
};

describe('placeListsModel', () => {
  it('saves one of our places as a site, by its own id', () => {
    expect(itemFromPlace(site)).toEqual({
      name: 'Kolaghat Plant',
      lat: 22.5,
      lng: 88.3,
      source: 'SITE',
      category: 'PLANT',
      sourceId: 's1',
    });
  });

  it('saves a landmark nobody owns as a landmark', () => {
    const item = itemFromPlace(landmark);
    expect(item.source).toBe('LANDMARK');
    expect(item.sourceId).toBe('p1');
    expect(item.name).toBe('Kolkata Dhaba');
  });

  it('saves a bare click on the map as a named pin', () => {
    const item = itemFromPlace({ lat: 22.5, lng: 88.3 });
    expect(item.source).toBe('PIN');
    expect(item.name).toBe('Pinned spot 22.5000, 88.3000');
    expect(item.sourceId).toBeUndefined();
  });

  it('says nothing about a place with no place on it', () => {
    expect(itemFromPlace(null)).toBeNull();
    expect(itemFromPlace({ name: 'Nowhere' })).toBeNull();
  });

  it('knows which lists already hold a place', () => {
    const item = itemFromPlace(site);
    expect(listsContaining([list], item)).toEqual(['l1']);
    expect(listsContaining([list], itemFromPlace(landmark))).toEqual([]);
    expect(listsContaining(null, item)).toEqual([]);
  });

  it('finds the item of a list for the same spot', () => {
    expect(findItem(list, itemFromPlace(site)).id).toBe('i1');
    expect(findItem(list, itemFromPlace(landmark))).toBeNull();
  });

  it('does not confuse two places on the same street', () => {
    expect(sameSpot({ source: 'PIN', lat: 22.5, lng: 88.3 }, { source: 'PIN', lat: 22.5, lng: 88.4 })).toBe(
      false,
    );
    expect(sameSpot({ source: 'PIN', lat: 22.5, lng: 88.3 }, { source: 'PIN', lat: 22.5, lng: 88.3 })).toBe(
      true,
    );
  });

  it('ticks a list that already holds the spot under another name or source', () => {
    // About 20 m north of the saved plant: the server would not add it again.
    const near = { name: 'Kolaghat gate', lat: 22.50018, lng: 88.3, source: 'LANDMARK' };
    expect(listsContaining([list], near)).toEqual(['l1']);
    expect(findItem(list, near).name).toBe('Kolaghat Plant');
    // About 40 m away it is another place.
    expect(listsContaining([list], { ...near, lat: 22.50036 })).toEqual([]);
  });

  it('prefers the very same record over a near one', () => {
    const two = {
      ...list,
      items: [{ id: 'i0', name: 'Gate', lat: 22.5, lng: 88.3, source: 'PIN' }, ...list.items],
    };
    expect(findItem(two, itemFromPlace(site)).id).toBe('i1');
  });

  it('saves a place learned from trips as our site, also before anyone confirms it', () => {
    expect(itemFromPlace({ ...site, status: 'PROPOSED' }).source).toBe('SITE');
  });

  it('draws the saved places on the map, in the colour of their list', () => {
    const pins = savedPins([list]);
    expect(pins).toHaveLength(1);
    expect(pins[0]).toMatchObject({
      id: 'l1:i1',
      listId: 'l1',
      name: 'Kolaghat Plant',
      lat: 22.5,
      lng: 88.3,
      color: '#3b82f6',
    });
  });

  it('draws only the lists that are shown', () => {
    const other = { id: 'l2', name: 'Later', items: [] };
    expect(savedPins([list, other], ['l2'])).toEqual([]);
    expect(savedPins([list, other], ['l1'])).toHaveLength(1);
  });

  it('gives a list without a colour one from the palette', () => {
    expect(listColor({ id: 'l3' }, 0)).toBe('#3b82f6');
    expect(listColor({ id: 'l3' }, 1)).toBe('#10b981');
    expect(listColor({ id: 'l3', color: '#123456' }, 1)).toBe('#123456');
  });

  it('names a pin after where it was', () => {
    expect(pinName(22.59366, 78.96287)).toBe('Pinned spot 22.5937, 78.9629');
  });
});
