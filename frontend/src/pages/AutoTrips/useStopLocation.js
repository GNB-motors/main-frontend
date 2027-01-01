import { useEffect, useState } from 'react';
import { resolvePlace } from '../../services/PlaceService';

export function useStopLocation(point, enabled = true) {
  const lat = point?.lat;
  const lng = point?.lng;
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (
      !enabled ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      return undefined;
    let alive = true;
    // PlaceService batches all visible rows and shares its cache with Places.
    resolvePlace(lat, lng).then((place) => {
      if (alive) setResult({ lat, lng, place });
    });
    return () => {
      alive = false;
    };
  }, [lat, lng, enabled]);
  return enabled && result && result.lat === lat && result.lng === lng ? result.place : null;
}
