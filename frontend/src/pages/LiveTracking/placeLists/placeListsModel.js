import { isOurPlace } from '../placePanelModel.js';

/**
 * placeListsModel — the rules behind the org's saved place lists.
 *
 * A place on the Track map is one of three things, and a saved item says
 * which: one of OUR places (a plant, a yard, a zone), a map landmark nobody
 * owns, or a spot the user pinned by clicking the map. The backend stores
 * that as `source`, so the rules live here and nowhere else.
 */

/** The colours a list may be drawn in, in the order they are offered. */
export const LIST_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

/** The name a pinned spot gets: where it was, to four decimals. */
export function pinName(lat, lng) {
  return `Pinned spot ${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`;
}

/** The colour of a list, falling back to the palette by position. */
export function listColor(list, index = 0) {
  const color = String(list?.color || '').trim();
  if (color) return color;
  return LIST_COLORS[index % LIST_COLORS.length];
}

/** A number we can put on the map, or null. */
function coordinate(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * The item body for a place — what is sent to the backend when a place is
 * saved into a list.
 *
 * Ours is a SITE, a landmark is a LANDMARK, and a bare click on the map is a
 * PIN named after where the pointer landed. Null comes back for anything we
 * could not put on a map at all.
 */
export function itemFromPlace(place) {
  if (!place) return null;
  const lat = coordinate(place.lat);
  const lng = coordinate(place.lng);
  if (lat === null || lng === null) return null;

  const name = String(place.name || '').trim();
  const isRawSpot = place.source === 'pin' || (!name && !place.source && !place.id);
  const source = isRawSpot ? 'PIN' : isOurPlace(place) ? 'SITE' : 'LANDMARK';

  const item = {
    name: isRawSpot ? pinName(lat, lng) : name || pinName(lat, lng),
    lat,
    lng,
    source,
  };
  const category = place.category || place.type;
  if (category) item.category = category;
  if (!isRawSpot) {
    const sourceId = place.sourceId ?? place.id;
    if (sourceId !== null && sourceId !== undefined) item.sourceId = String(sourceId);
  }
  if (place.note) item.note = place.note;
  return item;
}

/**
 * Are two items the same spot?
 *
 * The same place saved twice is matched by its source id; a pinned spot has
 * none, so it is matched by where it is.
 */
export function sameSpot(a, b) {
  if (!a || !b) return false;
  if (a.source && b.source && a.source !== b.source) return false;
  if (a.sourceId && b.sourceId) return String(a.sourceId) === String(b.sourceId);
  const latA = coordinate(a.lat);
  const latB = coordinate(b.lat);
  const lngA = coordinate(a.lng);
  const lngB = coordinate(b.lng);
  if (latA === null || latB === null || lngA === null || lngB === null) return false;
  return Math.abs(latA - latB) < 1e-6 && Math.abs(lngA - lngB) < 1e-6;
}

/** The ids of the lists that already hold this item. */
export function listsContaining(lists, item) {
  if (!Array.isArray(lists) || !item) return [];
  return lists
    .filter((list) => (list?.items || []).some((row) => sameSpot(row, item)))
    .map((list) => list.id);
}

/** The item of this list that is the same spot, or null. */
export function findItem(list, item) {
  if (!list || !item) return null;
  return (list.items || []).find((row) => sameSpot(row, item)) || null;
}

/**
 * The pins to draw on the map for the saved lists.
 *
 * `visibleIds` limits which lists are drawn; leave it out and every list is
 * drawn. Each pin carries its list's colour and name, so the map says which
 * list a pin came from.
 */
export function savedPins(lists, visibleIds) {
  if (!Array.isArray(lists)) return [];
  const allowed = visibleIds == null ? null : new Set(visibleIds);
  const pins = [];
  lists.forEach((list, index) => {
    if (!list) return;
    if (allowed && !allowed.has(list.id)) return;
    (list.items || []).forEach((item) => {
      const lat = coordinate(item?.lat);
      const lng = coordinate(item?.lng);
      if (lat === null || lng === null) return;
      pins.push({
        id: `${list.id}:${item.id}`,
        itemId: item.id,
        listId: list.id,
        listName: list.name,
        name: item.name,
        category: item.category,
        source: item.source,
        sourceId: item.sourceId,
        lat,
        lng,
        color: listColor(list, index),
      });
    });
  });
  return pins;
}
