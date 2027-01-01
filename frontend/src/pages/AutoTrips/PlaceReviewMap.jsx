import { useMemo } from 'react';
import PlacePreviewMap from '../PlaceHub/map/PlacePreviewMap.jsx';

/** Use the fleet's shared Google road/satellite renderer, as Track does. */
export default function PlaceReviewMap({ point }) {
  const lat = point?.lat;
  const lng = point?.lng;
  const radius = point?.radiusM;
  const valid =
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const points = useMemo(() => [{ id: 'stop', lat, lng }], [lat, lng]);
  const circles = useMemo(
    () =>
      Number.isFinite(radius) && radius > 0 ? [{ id: 'stop-area', lat, lng, radiusM: radius }] : [],
    [lat, lng, radius],
  );

  if (!valid)
    return (
      <div className="atx-place-review-map-empty">
        No location recorded for this stop. Review the linked trips for more context.
      </div>
    );

  return (
    <div className="atx-place-review-map-wrap">
      <PlacePreviewMap
        points={points}
        circles={circles}
        className="atx-place-review-map"
        label="Stop location map"
      />
      <a
        className="atx-place-map-link"
        href={`https://www.google.com/maps?q=${lat},${lng}`}
        target="_blank"
        rel="noreferrer"
      >
        Open location in Google Maps
      </a>
    </div>
  );
}
