import { MarkerF } from '@react-google-maps/api';
import { PLACE_ICON_SIZES } from '../../config/placeIcons.js';
import { googleMapsUrl } from '../../utils/googleMapsLink.js';
import { mapPlaceIcon } from '../LiveTracking/mapPlaceIcon.js';

/**
 * The trip's fuel drops on the replay map, ringed as a watch item. A drop the
 * replay has passed is filled, one still ahead is hollow. Clicking a drop opens
 * the spot in Google Maps. Render inside GoogleMap.
 */
export default function FuelIncidentMarkers({ marks }) {
  return marks.map((m) => (
    <MarkerF
      key={m.id}
      position={m.at}
      icon={mapPlaceIcon(
        { layer: 'pumps' },
        {
          size: m.passed ? PLACE_ICON_SIZES.tripTolls.visited : PLACE_ICON_SIZES.tripTolls.upcoming,
          hollow: !m.passed,
          // A false alarm stays on the map as a plain pin, never as a risk.
          risk: !m.waived,
        },
      )}
      title={m.title}
      clickable
      onClick={() =>
        window.open(
          googleMapsUrl({ lat: m.at.lat, lng: m.at.lng, name: m.title }),
          '_blank',
          'noopener,noreferrer',
        )
      }
      zIndex={6}
    />
  ));
}
