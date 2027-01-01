import { useMemo, useState } from 'react';
import { formatIst } from '../../utils/redesign/format';
import useElementWidth from '../Mileage/useElementWidth';
import { dayTicks, groupMarkers, percentAtTime, stepFix, timeAtPercent } from './trackTimeScale';
import { eventMarkers, eventStyle, groupTitle, legStrips, stopBlocks } from './trackTimelineModel';

/** The room one marker needs before it touches its neighbour. */
const MARKER_PX = 20;
/** The room a day label needs. */
const DAY_LABEL_PX = 52;
const MINUTE_MS = 60000;

/**
 * TrackScrubber — the bar of the Track timeline.
 *
 * Every mark, the playhead and every click are placed by time, on the same
 * scale, so clicking a marker lands on the moment it stands for.
 */
export default function TrackScrubber({
  track,
  points,
  span,
  time,
  distanceText = null,
  onSeekToTime,
}) {
  const [barRef, barWidth] = useElementWidth(600);
  const [hoverPercent, setHoverPercent] = useState(null);

  const strips = useMemo(() => legStrips(track?.segments, span), [track, span]);
  const stops = useMemo(() => stopBlocks(track?.stops, span), [track, span]);
  const markers = useMemo(
    () => groupMarkers(eventMarkers(track?.events, span), barWidth, MARKER_PX),
    [track, span, barWidth],
  );
  const days = useMemo(() => dayTicks(span, barWidth, DAY_LABEL_PX), [span, barWidth]);

  const percent = time ? percentAtTime(span, time) : 0;

  const percentAtPointer = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !span) return null;
    return Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
  };

  const seekTo = (at) => {
    if (at) onSeekToTime?.(at);
  };

  const handleClick = (event) => {
    const at = percentAtPointer(event);
    if (at !== null) seekTo(timeAtPercent(span, at));
  };

  const handleKey = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    seekTo(stepFix(points, time, event.key === 'ArrowRight' ? 1 : -1));
  };

  return (
    <div ref={barRef} className="lt-scrub">
      {days.map((day) => (
        <span
          key={day.at}
          aria-hidden="true"
          className="lt-scrub-day"
          style={{ left: `${day.left}%` }}
        >
          {day.label ? <span className="lt-scrub-day-label">{day.label}</span> : null}
        </span>
      ))}

      {markers.map(({ left, items }, i) => {
        const title = groupTitle(items);
        const kinds = new Set(items.map((item) => item.kind));
        const style = kinds.size === 1 ? eventStyle(items[0].kind) : null;
        return (
          <button
            key={`${items[0].kind}-${items[0].at.getTime()}-${i}`}
            type="button"
            title={title}
            aria-label={title}
            onClick={() => seekTo(items[0].at)}
            className={`lt-scrub-marker ${items.length > 1 ? 'is-group' : `is-${style.shape}`}`}
            style={{ left: `${left}%`, '--mark': style?.color ?? 'var(--ui-ink-3)' }}
          >
            {items.length > 1 ? items.length : null}
          </button>
        );
      })}

      <div
        role="slider"
        tabIndex={0}
        aria-label="Position in the drive"
        aria-valuemin={0}
        aria-valuemax={span ? Math.round(span.length / MINUTE_MS) : 0}
        aria-valuenow={span && time ? Math.round((time.getTime() - span.from) / MINUTE_MS) : 0}
        aria-valuetext={[time ? formatIst(time) : null, distanceText].filter(Boolean).join(', ')}
        onClick={handleClick}
        onKeyDown={handleKey}
        onMouseMove={(event) => setHoverPercent(percentAtPointer(event))}
        onMouseLeave={() => setHoverPercent(null)}
        className="lt-scrub-slider"
      >
        <div className="lt-scrub-bar">
          {strips.map((strip) => (
            <span
              key={strip.key}
              className="lt-scrub-leg"
              style={{ left: `${strip.left}%`, width: `${strip.width}%`, background: strip.color }}
            />
          ))}
          {/* What is still to play is faded, so the colours stay readable. */}
          <span aria-hidden="true" className="lt-scrub-ahead" style={{ left: `${percent}%` }} />
        </div>

        {hoverPercent !== null ? (
          <span className="lt-scrub-hover" style={{ left: `${hoverPercent}%` }}>
            {formatIst(timeAtPercent(span, hoverPercent))}
          </span>
        ) : null}

        {span ? (
          <span
            aria-hidden="true"
            data-testid="track-playhead"
            className="lt-scrub-playhead"
            style={{ left: `${percent}%` }}
          />
        ) : null}
      </div>

      <div className="lt-scrub-stops">
        {stops.map((stop) => (
          // The trip log lists every stop, so the keyboard does not have to
          // walk through all of them here.
          <button
            key={stop.key}
            type="button"
            tabIndex={-1}
            title={stop.title}
            aria-label={stop.title}
            onClick={() => seekTo(stop.at)}
            className="lt-scrub-stop"
            style={{ left: `${stop.left}%`, width: `${stop.width}%` }}
          />
        ))}
      </div>
    </div>
  );
}
