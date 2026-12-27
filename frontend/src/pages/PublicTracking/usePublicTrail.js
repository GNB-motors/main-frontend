import { useCallback, useRef, useState } from 'react';
import { ShareService } from '../../services/ShareService';

/** The trail of one share link: read once, and again only after a failure. */
export default function usePublicTrail(token) {
  const [state, setState] = useState({ phase: 'idle', points: [], road: null });
  const startedRef = useRef(false);

  const load = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    setState((prev) => ({ ...prev, phase: 'loading' }));
    ShareService.getPublicShareTrail(token)
      .then((data) => {
        const points = (data?.points || [])
          .filter((p) => p.latitude != null && p.longitude != null)
          .map((p) => ({ lat: p.latitude, lng: p.longitude }));
        const road = data?.road?.segments?.length ? data.road : null;
        setState({ phase: 'ready', points, road });
      })
      .catch(() => {
        // Not the same as an empty trail: say so and let the viewer try again.
        startedRef.current = false;
        setState({ phase: 'failed', points: [], road: null });
      });
  }, [token]);

  return { ...state, load };
}
