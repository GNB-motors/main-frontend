import { timelineKey } from './trackTimelineModel';

/** What the colours on the timeline mean. It names only what this drive has. */
export default function TrackTimelineKey({ track }) {
  const { legs, marks } = timelineKey(track);
  if (!legs.length && !marks.length) return null;
  return (
    <ul className="lt-scrub-key" aria-label="What the bar shows">
      {legs.map((leg) => (
        <li key={leg.kind}>
          <span aria-hidden="true" className="is-leg" style={{ background: leg.color }} />
          {leg.label}
        </li>
      ))}
      {marks.map((mark) => (
        <li key={mark.kind}>
          <span
            aria-hidden="true"
            className={`is-${mark.shape}`}
            style={{ background: mark.color }}
          />
          {mark.label}
        </li>
      ))}
    </ul>
  );
}
