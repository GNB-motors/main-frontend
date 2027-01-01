import { useMemo } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatDuration, formatIst } from '../../utils/redesign/format';
import { PLAYBACK_SPEEDS } from './trackPlayback';
import { buildDistance, coveredKmAt, rangeEdges, trackSpan } from './trackTimeScale';
import { buildPlayPath, playheadAt } from './trackPlayhead';
import { truckState } from './trackTimelineModel';
import TrackScrubber from './TrackScrubber.jsx';
import TrackTimelineHeader from './TrackTimelineHeader.jsx';
import TrackTimelineKey from './TrackTimelineKey.jsx';
import './TrackTimeline.css';

const count = (value) => Number(value).toLocaleString('en-IN');

export default function TrackTimeline({
  track,
  points = [],
  playheadIndex = 0,
  playheadTime = null,
  isPlaying = false,
  speed = 1,
  onTogglePlay,
  onSpeedChange,
  onSeekToTime,
  onExit,
  onApplyRange,
  from = null,
  to = null,
  tollStatus = null,
}) {
  const summary = track?.summary ?? null;
  const events = track?.events;
  const span = useMemo(() => trackSpan(points), [points]);
  const distance = useMemo(
    () => buildDistance(points, events, summary?.km),
    [points, events, summary],
  );

  const currentPoint = points[playheadIndex] ?? points[0] ?? null;
  const time = playheadTime ?? currentPoint?.t ?? null;
  // The range can begin before the first fix; the truck's story does not.
  const currentTime = time ? new Date(Math.max(new Date(time), span?.from ?? 0)) : null;

  // The same answer as the truck on the map, so the two never disagree.
  const path = useMemo(() => buildPlayPath(points, events), [points, events]);
  const head = currentTime ? playheadAt(path, currentTime) : null;
  const canPlay = points.length > 1;

  const covered = currentTime ? coveredKmAt(distance, currentTime) : null;
  const distanceText = covered === null ? null : `${covered.toFixed(1)} of ${summary.km} km`;

  const { startsLate, endsEarly } = rangeEdges(span, { from, to });

  return (
    <div className="ov-track-bar track-replay-console flex flex-col gap-2.5 rounded-2xl border border-slate-300/90 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3.5 shadow-2xl shadow-slate-900/15 dark:shadow-black/50">
      <TrackTimelineHeader
        time={currentTime}
        state={truckState(head)}
        distanceText={distanceText}
        isPlaying={isPlaying}
        from={from}
        to={to}
        onApplyRange={onApplyRange}
        onExit={onExit}
      />

      <div className="lt-replay-player flex items-center gap-3">
        {/* Media Controls Group */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Rewind to Start */}
          <button
            type="button"
            onClick={() => span && onSeekToTime?.(new Date(span.from))}
            disabled={!span}
            title="Rewind to start"
            aria-label="Rewind to start"
            className="flex size-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors disabled:pointer-events-none disabled:opacity-45"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>

          {/* Primary High-Tech Play/Pause Button */}
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!canPlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-indigo-700 text-white shadow-md shadow-blue-500/30 hover:from-blue-500 hover:to-indigo-600 active:scale-95 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPlaying ? (
              <Pause size={18} fill="currentColor" aria-hidden="true" />
            ) : (
              <Play size={18} fill="currentColor" className="ml-0.5" aria-hidden="true" />
            )}
          </button>

          {/* Segmented Speed Controller */}
          <div
            className="flex items-center rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 ml-1"
            role="group"
            aria-label="Playback speed"
          >
            {PLAYBACK_SPEEDS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onSpeedChange(value)}
                aria-pressed={speed === value}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  speed === value
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {value}×
              </button>
            ))}
          </div>
        </div>

        {span ? (
          <span className="lt-replay-first-fix shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {formatIst(span.from)}
          </span>
        ) : null}
        <TrackScrubber
          track={track}
          points={points}
          span={span}
          time={currentTime}
          distanceText={distanceText}
          onSeekToTime={onSeekToTime}
        />
        {span ? (
          <span className="lt-replay-last-fix shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {formatIst(span.to)}
          </span>
        ) : null}
      </div>

      <div className="lt-replay-foot">
        <TrackTimelineKey track={track} />
        {track && !points.length ? (
          <p className="lt-replay-note">No GPS points for this period. Pick another date range.</p>
        ) : null}
        {startsLate ? (
          <p className="lt-replay-note">No fix before {formatIst(startsLate)} in this range.</p>
        ) : null}
        {endsEarly ? (
          <p className="lt-replay-note">
            No fix after {formatIst(endsEarly)}: nothing came from the truck for the rest of this
            range.
          </p>
        ) : null}
        {track?.downsampled ? (
          <p className="lt-replay-note">
            The path is simplified: {count(points.length)} of {count(track.rawCount)} fixes are
            drawn. Pick a shorter range to see them all.
          </p>
        ) : null}
      </div>

      {summary ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-400 font-medium tabular-nums">
          <span className="flex flex-wrap items-center gap-1.5">
            <strong>{summary.km == null ? 'Distance not known' : `${summary.km} km`}</strong>
            {summary.driveMin == null ? '' : ` · ${formatDuration(summary.driveMin)} driving`}
            {summary.stopMin == null ? '' : ` · ${formatDuration(summary.stopMin)} stopped`}
            {summary.maxKmh ? ` · top ${summary.maxKmh} km/h` : ''}
          </span>
          {tollStatus}
        </div>
      ) : null}
    </div>
  );
}
