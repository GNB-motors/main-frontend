import { sumKnown } from '../../../../utils/measured';
import { inr } from '../../routeHubFormat';

export const STATUS_FILTERS = [
  { key: 'all', label: 'All statuses' },
  { key: 'OPEN', label: 'Please review', ic: 'alert', c: 'var(--tone-warn)' },
  { key: 'REVIEWED', label: 'Reviewed', ic: 'check', c: 'var(--tone-ok)' },
];

/** Which part of the trip the truck was on. NONE = outside any trip. */
export const LEG_FILTERS = [
  { key: 'all', label: 'Any leg' },
  { key: 'LADEN', label: 'Loaded' },
  { key: 'RETURN', label: 'Empty, driving back' },
  { key: 'NONE', label: 'Unscheduled / Off-trip' },
];

export const REVIEW_REASONS = [
  { key: 'ROAD_CLOSED', label: 'Road closed / diversion' },
  { key: 'FUEL', label: 'Went for fuel' },
  { key: 'DELIVERY', label: 'Extra delivery or pickup' },
  { key: 'DRIVER', label: 'Driver took a wrong or own route' },
  { key: 'AUTHORISED', label: 'Authorised by us' },
  { key: 'OTHER', label: 'Other' },
];

export const reasonLabel = (key) => REVIEW_REASONS.find((r) => r.key === key)?.label || null;

/** The ₹/km behind a detour's cost: the figure over its km, or the trip's own rate on the detail. */
function ratePerKm(d) {
  // Under a kilometre the rounding of the two figures shows in the rate.
  if (costKnown(d) && Number(d.extraKmEstimate) >= 1) {
    return Number(d.estimatedExtraCostInr) / Number(d.extraKmEstimate);
  }
  return d.costBasis === 'TRIP' ? (d.costPerKmInr ?? null) : null;
}

/**
 * How a detour's ₹ was worked out: this trip's own cost per km, what this truck cost on its recent
 * trips (the trip has no rate yet), or a flat rate, which is only a rough estimate.
 */
export function costBasisLabel(d) {
  const rate = ratePerKm(d);
  const perKm = rate == null ? null : `₹${Math.round(rate)}/km`;
  if (d.costBasis === 'TRIP') return `at this trip's ${perKm ?? 'own cost per km'}`;
  if (d.costBasis === 'VEHICLE') return `at this truck's recent ${perKm ?? 'cost per km'}`;
  return `rough estimate at a flat ${perKm ?? 'rate'}`;
}

/** A cost nobody's own rate stands behind: shown with a "~". */
export const isRoughCost = (d) => !['TRIP', 'VEHICLE'].includes(d.costBasis);

/** What the driven km were compared with, or null on an event that does not say. */
export function extraBasisLabel(d) {
  if (d?.extraKmBasis === 'ROUTE') return 'vs the usual route';
  if (d?.extraKmBasis === 'CHORD') return 'vs a straight line, rough';
  return null;
}

/** How far off it went: km driven on other roads (road engine), else the farthest it got. */
export function distanceText(d) {
  if (d.offRouteKm != null) return `${Number(d.offRouteKm).toFixed(1)} km on other roads`;
  if (d.maxOffKm != null) return `up to ${Number(d.maxOffKm).toFixed(1)} km away`;
  return 'distance unknown';
}

/**
 * Whether the extra distance is a measurement. A truck 9.9 km off its road
 * with "+0.0 km extra" means there was no usual road to compare against
 * (fewer than two of the fleet's own trips used it), so we show a dash.
 */
export function extraKnown(d) {
  if (!d) return false;
  if (d.source === 'ROAD_ENGINE' || d.enrichment?.status === 'UNAVAILABLE') return false;
  if (d.extraKmEstimate == null) return false;
  return !(Number(d.extraKmEstimate) === 0 && Number(d.maxOffKm || 0) >= 1);
}

/**
 * Whether the extra cost is a measurement: it needs both the extra distance
 * and a cost for it. Otherwise we show a dash rather than a ₹0 that looks free.
 */
export function costKnown(d) {
  if (!extraKnown(d)) return false;
  return d.estimatedExtraCostInr != null;
}

/**
 * The totals of a group of detours. Only the detours whose figure was
 * measured go into a sum: a detour the server could not measure is unknown,
 * and adding it as zero would report a distance nobody drove. The sum is
 * null when nothing was measured, so the screen can print a dash instead of
 * 0 km or ₹0, and the `unknown` counts say how many detours are left out.
 */
export function groupTotals(events = []) {
  const list = Array.isArray(events) ? events : [];
  const extra = sumKnown(list.map((d) => (extraKnown(d) ? d.extraKmEstimate : null)));
  const cost = sumKnown(list.map((d) => (costKnown(d) ? d.estimatedExtraCostInr : null)));
  return {
    extraKm: extra.sum,
    costInr: cost.sum,
    extraKnown: extra.known,
    extraUnknown: extra.unknown,
    costKnown: cost.known,
    costUnknown: cost.unknown,
    total: list.length,
  };
}

/**
 * "2 of 5 detours not measured" - how many detours a sum leaves out. Null
 * when every one of them was measured, so there is nothing to say.
 */
export function notMeasuredNote(unknown, total, noun = 'detour') {
  if (!unknown || !total) return null;
  return `${unknown} of ${total} ${total === 1 ? noun : `${noun}s`} not measured`;
}

/**
 * Whether a group's cost total is a figure somebody measured.
 *
 * The server's `openCostInr` is evidence when it is positive. A ₹0 from the
 * server only counts when at least one detour in the list carries a measured
 * cost - otherwise nobody priced these detours and the zero would read as
 * "this detour was free".
 */
export function costTotalKnown(summaryCost, totals) {
  if (summaryCost == null) return false;
  if (summaryCost > 0) return true;
  return (totals?.costKnown ?? 0) > 0;
}

/**
 * The one-line summary of a group of detours: how many detours, the extra
 * distance and the extra cost. A figure nobody measured is a dash, never
 * 0 km or ₹0, and a partly measured figure says how many detours it left
 * out.
 */
export function groupSummaryText(g) {
  const events = g?.events || [];
  const totals = groupTotals(events);
  const extraNote = notMeasuredNote(totals.extraUnknown, totals.total);
  const costNote = notMeasuredNote(totals.costUnknown, totals.total);
  const extra = totals.extraKm != null ? `+${Number(totals.extraKm).toFixed(1)} km` : 'extra km —';
  const cost = totals.costInr != null ? inr(totals.costInr) : 'cost —';
  return [
    `${events.length} ${events.length === 1 ? 'detour' : 'detours'}`,
    `${extra}${extraNote ? ` (${extraNote})` : ''}`,
    `${cost}${costNote ? ` (${costNote})` : ''}`,
  ].join(' · ');
}

/** Why a detour can be shown without an extra-distance/cost estimate. */
export function enrichmentReason(d) {
  if (d?.enrichment?.message) return d.enrichment.message;
  if (d?.source === 'ROAD_ENGINE') {
    return 'This event measures distance driven off the usual road. Extra distance and cost are not calculated for this detector.';
  }
  return 'Extra distance and cost are unavailable because a comparable route and a complete exit-and-return track have not been verified.';
}

export const isOpen = (d) => String(d.status || '').toUpperCase() === 'OPEN';

export const normalisePlate = (s) =>
  String(s || '')
    .replace(/[-\s]/g, '')
    .toLowerCase();

export function legLabel(trip) {
  if (!trip) return 'Unscheduled Run';
  if (trip.leg === 'LADEN') return 'Loaded';
  if (trip.leg === 'RETURN') return 'Empty, driving back';
  return 'On trip';
}

/** Why a trip has no drop name: not there yet, never found, or found without a name. */
function missingDrop(trip) {
  // A backend without `hasDrop` calls every trip without a drop open; its status says otherwise.
  const open = trip.tripOpen && (!trip.tripStatus || trip.tripStatus === 'OPEN');
  if (open) return 'still on the road';
  return trip.tripOpen || trip.hasDrop === false ? 'drop not found' : 'drop not named';
}

/** "Plant A → Durgapur Site (+1 drop)"; a trip still on the road has no drop yet. */
export function tripLabel(trip) {
  if (!trip) return null;
  const from = trip.pickupName || 'Unnamed pickup';
  const to = trip.dropName || missingDrop(trip);
  const extra = trip.extraDropCount
    ? ` (+${trip.extraDropCount} drop${trip.extraDropCount > 1 ? 's' : ''})`
    : '';
  return `${from} → ${to}${extra}`;
}

/**
 * Meaningful title for a deviation group or event:
 * 1. Trip route label if on an ERP trip (e.g. "Plant A → Durgapur Site")
 * 2. Learned corridor name if known (e.g. "NH19 Corridor Transit")
 * 3. Quantified detour distance (e.g. "Unscheduled Transit · +19.0 km")
 * 4. Fallback: "Unscheduled Fleet Transit"
 */
export function deviationGroupTitle(g) {
  if (g?.trip) return tripLabel(g.trip);
  const firstEv = g?.events ? g.events[0] : g;
  if (firstEv?.corridorLabel) return firstEv.corridorLabel;
  const extra = g?.extraKm ?? firstEv?.extraKmEstimate;
  if (extra != null && Number(extra) > 0) {
    return `Unscheduled Transit · +${Number(extra).toFixed(1)} km`;
  }
  // A road-engine detour carries km driven off the usual road (#150), not a farthest-off point.
  const offRoad = firstEv?.offRouteKm;
  if (offRoad != null && Number(offRoad) > 0) {
    return `Unscheduled Detour · ${Number(offRoad).toFixed(1)} km off the usual road`;
  }
  const maxOff = firstEv?.maxOffKm;
  if (maxOff != null && Number(maxOff) > 0) {
    return `Unscheduled Detour · ${Number(maxOff).toFixed(1)} km off-route`;
  }
  return 'Unscheduled Fleet Transit';
}

/**
 * Meaningful subtitle providing date/time/corridor context instead of "Between two known places".
 */
export function deviationGroupSubtitle(g) {
  if (g?.trip) return `Trip of ${shortDay(g.trip.ladenFrom)}`;
  const firstEv = g?.events ? g.events[0] : g;
  const day = shortDay(firstEv?.startedAt || firstEv?.detectedAt);
  const windowStr = runWindow(firstEv);
  const timeContext = windowStr ? `${day} · ${windowStr}` : day;
  if (firstEv?.corridorLabel) {
    return `Corridor deviation · ${timeContext}`;
  }
  return `No active ERP trip · ${timeContext}`;
}

/** Plate, trip places and the route label all match a search. */
export function matchesSearch(d, q) {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (normalisePlate(d.registrationNumber).includes(normalisePlate(q))) return true;
  return [d.corridorLabel, d.trip?.pickupName, d.trip?.dropName]
    .filter(Boolean)
    .some((s) => s.toLowerCase().includes(needle));
}

/**
 * Rows grouped by the trip they happened on, in the order the feed sorted
 * them. A run outside any trip is its own group.
 *
 * The group totals count only what was measured: a group where nothing was
 * measured has no distance and no cost (both null), and says how many of its
 * detours were not measured.
 */
export function groupByTrip(rows) {
  const groups = [];
  const byTrip = new Map();
  for (const d of rows) {
    const id = d.trip?.autoTripId ? String(d.trip.autoTripId) : null;
    let g = id ? byTrip.get(id) : null;
    if (!g) {
      g = {
        key: id || `event:${d._id}`,
        autoTripId: id,
        trip: d.trip || null,
        registrationNumber: d.registrationNumber,
        events: [],
        extraKm: null,
        costInr: null,
        open: 0,
      };
      groups.push(g);
      if (id) byTrip.set(id, g);
    }
    g.events.push(d);
    if (isOpen(d)) g.open += 1;
  }
  for (const g of groups) {
    g.events.sort(
      (a, b) => new Date(a.startedAt || a.detectedAt) - new Date(b.startedAt || b.detectedAt),
    );
    const totals = groupTotals(g.events);
    g.extraKm = totals.extraKm;
    g.costInr = totals.costInr;
    g.totals = totals;
  }
  return groups;
}

/** "21:18", Indian time wherever the browser is. */
export const clock = (d) =>
  new Date(d).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });

/** When it left and came back: the last fix on the usual route and the first one back on it. */
export const leftAt = (d) => d.geometry?.exitPoint?.at ?? d.startedAt ?? null;
export const backAt = (d) => d.geometry?.rejoinPoint?.at ?? d.endedAt ?? null;

/** Minutes between the two, so the length always matches the times beside it. */
export const minutesOff = (from, to) =>
  from && to ? Math.round((new Date(to) - new Date(from)) / 60000) : null;

/** "14:05–14:43 · 38 min" (the end is omitted for a one-fix run). */
export function runWindow(d) {
  if (!d.startedAt) return null;
  const [from, to] = [leftAt(d), backAt(d)];
  return to ? `${clock(from)}–${clock(to)} · ${minutesOff(from, to)} min` : clock(from);
}

/** "14 Oct", the Indian day. */
export const shortDay = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
      })
    : '—';

/** Date inputs are Indian calendar days; the API wants instants covering the whole IST day. */
export function dayRange(from, to) {
  return {
    from: from ? new Date(`${from}T00:00:00+05:30`).toISOString() : undefined,
    to: to ? new Date(`${to}T23:59:59.999+05:30`).toISOString() : undefined,
  };
}
