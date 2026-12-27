import { MarkerF } from '@react-google-maps/api';
import { formatIst } from '../../utils/redesign/format';
import { createTrailEndpointIcon } from './trailMarkerIcons';

/** The first and the last fix of the period: the same S and E pins the trail has. */
export default function TrackEndPins({ points, color }) {
  const list = Array.isArray(points) ? points : [];
  if (list.length < 2) return null;
  const ends = [
    { mark: 'S', what: 'Start', point: list[0] },
    { mark: 'E', what: 'End', point: list[list.length - 1] },
  ];
  return ends.map(({ mark, what, point }) => (
    <MarkerF
      key={mark}
      position={{ lat: point.lat, lng: point.lng }}
      icon={createTrailEndpointIcon(mark, color)}
      title={`${what} · ${formatIst(point.t)}`}
      zIndex={58}
    />
  ));
}
