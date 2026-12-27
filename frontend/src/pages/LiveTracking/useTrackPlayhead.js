import { useMemo } from 'react';
import { toLayers } from '../../lib/roadTrail';
import { buildPlayPath, playheadAt } from './trackPlayhead';

/** The replayed truck on the map: its fixes, and where it is at the playhead. */
export default function useTrackPlayhead(track, time, roadTrail) {
  const trackPoints = useMemo(() => (Array.isArray(track?.points) ? track.points : []), [track]);
  const roadLayers = useMemo(
    () => (roadTrail?.mode === 'MATCHED' ? toLayers(roadTrail) : []),
    [roadTrail],
  );
  const path = useMemo(
    () => buildPlayPath(trackPoints, track?.events, roadLayers),
    [trackPoints, track, roadLayers],
  );
  const trackPlayhead = useMemo(
    () => (track && time ? playheadAt(path, time) : null),
    [track, path, time],
  );
  return { trackPoints, trackPlayhead };
}
