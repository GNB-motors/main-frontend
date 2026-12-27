import { useMemo } from 'react';
import { sketchCircles } from './model/regionRows.js';

const W = 72;
const H = 44;

/**
 * The points of one group to scale, as a drawing in the row: far apart or on
 * top of each other is seen at a glance. The real map opens with the review.
 */
export default function RegionSketch({ region }) {
  const circles = useMemo(() => sketchCircles(region, W, H), [region]);
  return (
    <svg
      className="pi-region-sketch"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
    >
      {circles.map((c) => (
        <circle key={c.id} cx={c.cx} cy={c.cy} r={c.r} />
      ))}
    </svg>
  );
}
