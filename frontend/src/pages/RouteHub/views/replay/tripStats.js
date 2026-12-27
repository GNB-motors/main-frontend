import spanText from './replaySpan.js';
import { isNoMovement, NO_MOVEMENT } from './replayMovement.js';

/**
 * The four figures above the replay canvas.
 *
 * A vehicle that never moved is a real answer: the distance says so in words
 * ("No movement in this period"), so nobody reads a bare "0 km" as a broken
 * measurement. A measurement nobody took stays "—" instead of becoming a zero.
 */
export default function tripStats(trip) {
  if (!trip) return [];

  // One fix has no distance and no duration: unknown, not zero.
  const only = trip.fixes?.length === 1;
  const km = !only && Number.isFinite(Number(trip.km)) ? Number(trip.km) : null;
  const still = isNoMovement(trip);
  const distanceLabel = trip.distanceSource === 'road' ? 'Road distance' : 'Straight-line distance';

  return [
    [
      'split',
      distanceLabel,
      still ? NO_MOVEMENT : km == null ? '—' : `${Math.round(km)} km`,
      'var(--tone-info)',
      still ? 'the fixes stay at one place' : null,
    ],
    ['clock', 'Time span', only ? '—' : spanText(trip.durationMin), 'var(--tone-ok)'],
    [
      'gauge',
      'Avg speed',
      trip.avg == null ? '—' : `${trip.avg} km/h`,
      'var(--tone-warn)',
      still ? 'the vehicle never moved' : null,
    ],
    [
      'zap',
      'Peak',
      trip.peak == null ? '—' : `${trip.peak} km/h`,
      'var(--tone-bad)',
      trip.peak == null ? 'no speed was recorded' : null,
    ],
  ];
}
