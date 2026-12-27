import { modelLabel } from '../../../LiveTracking/vehiclePanelModel';
import { minsOf } from './overspeedHelpers.js';

const PURPLE = { c: 'var(--tone-insight)', tint: 'var(--tone-insight-tint)' };
const BLUE = { c: 'var(--tone-info)', tint: 'var(--tone-info-tint)' };
const RED = { c: 'var(--tone-bad)', tint: 'var(--tone-bad-tint)' };

/** Peak and its distance over the limit; "—" while nothing is known. */
function peakKpi(peak, thr, known) {
  return {
    ic: 'zap',
    l: 'Peak speed',
    v: peak || '—',
    u: peak ? 'km/h' : '',
    s: peak
      ? `${Math.round(peak - thr)} km/h over the limit`
      : known
        ? 'no events in window'
        : 'not measured',
    ...RED,
    vc: peak ? 'var(--tone-bad)' : undefined,
  };
}

/** The four figures above one truck's audit. */
export function truckKpis({ detail, events, vehicle, thr, dur, rangeLabel }) {
  return [
    {
      accent: 1,
      ic: 'gauge',
      l: 'Sustained events',
      v: events.length,
      s: `over ${thr} km/h for ${dur}+ min · ${rangeLabel}`,
    },
    {
      ic: 'truck',
      l: 'Vehicle',
      v: vehicle?.registrationNumber || detail.registrationNumber || '—',
      s: modelLabel(vehicle?.model) || 'connected fleet vehicle',
      ...BLUE,
    },
    {
      ic: 'clock',
      l: 'Longest event',
      v: events.reduce((a, e) => Math.max(a, minsOf(e.durationSec)), 0),
      u: 'min',
      s: 'continuous time over the limit',
      ...PURPLE,
    },
    peakKpi(
      events.reduce((a, e) => Math.max(a, e.maxSpeedKmh || 0), 0),
      thr,
      true,
    ),
  ];
}

/**
 * The four figures above the fleet audit. `totals` is null when the audit did
 * not load or no truck sent GPS: every figure is then "—", never a 0 that
 * reads as an all-clear.
 */
export function fleetKpis({ totals, thr, dur, rangeLabel }) {
  const known = Boolean(totals);
  const fleetSize = totals?.vehicleCount;
  const heard = totals?.vehiclesWithData;
  return [
    {
      accent: 1,
      ic: 'gauge',
      l: 'Sustained events',
      v: totals?.eventCount ?? '—',
      s: `over ${thr} km/h for ${dur}+ min · ${rangeLabel}`,
    },
    {
      ic: 'truck',
      l: 'Vehicles flagged',
      v: totals?.vehiclesFlagged ?? '—',
      u: fleetSize != null ? `of ${fleetSize}` : '',
      s:
        heard != null && fleetSize != null && heard < fleetSize
          ? `${heard} of ${fleetSize} sent GPS`
          : 'connected fleet vehicles',
      ...BLUE,
    },
    {
      ic: 'clock',
      l: 'Longest event',
      v: totals?.longestDurationSec != null ? minsOf(totals.longestDurationSec) : '—',
      u: totals?.longestDurationSec != null ? 'min' : '',
      s: 'continuous time over the limit',
      ...PURPLE,
    },
    peakKpi(totals?.peakSpeedKmh, thr, known),
  ];
}
