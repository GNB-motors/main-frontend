import { useGoogleMap } from '@react-google-maps/api';
import { memo, useEffect, useRef } from 'react';

const EMPTY = [];

/** The pin of a saved place: the list's colour, ringed in white. */
function pinIcon(maps, color, selected) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">` +
    `<circle cx="20" cy="20" r="15" fill="${color}" stroke="#ffffff" stroke-width="3"/>` +
    `</svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new maps.Size(40, 40),
    anchor: new maps.Point(20, 20),
    zIndex: selected ? 800 : 400,
  };
}

/**
 * SavedPlacesLayer — the saved places on the map.
 *
 * Each pin is drawn in the colour of the list it came from, and says the
 * name of the place when the pointer rests on it. Clicking a pin puts the
 * rail on that saved place.
 */
function SavedPlacesLayer({ pins = EMPTY, selectedId = null, onPick }) {
  const map = useGoogleMap();
  const live = useRef({ markers: new Map() });
  const pick = useRef(onPick);

  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(
    () => () => {
      const current = live.current;
      current.markers.forEach(({ marker, listener }) => {
        listener.remove();
        marker.setMap(null);
      });
      current.markers.clear();
    },
    [],
  );

  useEffect(() => {
    if (!map || !window.google?.maps) return undefined;
    const maps = window.google.maps;
    const current = live.current;
    const desired = new Map(
      pins
        .filter((pin) => Number.isFinite(pin?.lat) && Number.isFinite(pin?.lng))
        .map((pin) => [pin.id, pin]),
    );

    for (const [key, entry] of current.markers) {
      if (desired.has(key)) continue;
      entry.listener.remove();
      entry.marker.setMap(null);
      current.markers.delete(key);
    }

    for (const [key, pin] of desired) {
      const signature = `${pin.lat},${pin.lng},${pin.color},${pin.name}`;
      const existing = current.markers.get(key);
      if (existing) {
        if (existing.signature === signature) continue;
        existing.listener.remove();
        existing.marker.setMap(null);
      }
      const marker = new maps.Marker({
        position: { lat: pin.lat, lng: pin.lng },
        icon: pinIcon(maps, pin.color, pin.id === selectedId),
        title: pin.name,
        clickable: true,
        zIndex: pin.id === selectedId ? 800 : 400,
      });
      const listener = marker.addListener('click', () => pick.current?.(pin));
      current.markers.set(key, { marker, listener, signature });
    }
    return undefined;
  }, [map, pins, selectedId]);

  return null;
}

export default memo(SavedPlacesLayer);
