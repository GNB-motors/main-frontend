import ToneBadge from '../../../../components/redesign/ToneBadge';
import { PARTIAL_LABEL } from '../../../../utils/measured';
import { costTotalKnown, groupTotals, notMeasuredNote } from '../deviation/deviationRules.js';
import { inr, inrK } from '../../routeHubFormat';
import { OS_MIN_MIN, OS_THRESHOLD } from './overviewConstants.js';
import { distanceCoverage } from './overviewDistance.js';

const NOT_LOADED = 'Could not be loaded';

/** The distance covers only the trucks it was measured on, so it says how many. */
function distanceKpi({ utilization, vehicles, rangeLabel }) {
  const { distanceKm, note, partial } = distanceCoverage(utilization);
  const trucks = utilization?.vehicles?.length ?? vehicles.length;
  return {
    accent: 1,
    ic: 'truck',
    l: 'Distance covered',
    v: distanceKm != null ? Math.round(distanceKm).toLocaleString('en-IN') : '—',
    u: distanceKm != null ? 'km' : '',
    s: (
      <>
        {`${trucks} vehicles · last ${rangeLabel}${note ? ` · ${note}` : ''}`}
        {partial ? (
          <>
            {' '}
            <ToneBadge tone="watch">{PARTIAL_LABEL}</ToneBadge>
          </>
        ) : null}
      </>
    ),
  };
}

/**
 * A detour cost nobody estimated is unknown, not ₹0. The server's total is a
 * figure only when it is positive, or when a zero stands behind a detour that was
 * priced; else the measured detours are added up and the others are counted.
 */
function deviationKpi({ deviation, open }) {
  const totals = groupTotals(open.events);
  const serverCost = deviation?.summary?.openCostInr ?? null;
  const fromServer = costTotalKnown(serverCost, totals);
  const cost = fromServer ? serverCost : totals.costInr;
  const note = fromServer
    ? 'server total for all open detours'
    : notMeasuredNote(totals.costUnknown, totals.total);
  const costText =
    fromServer || totals.costKnown > 0
      ? `${inr(cost)} est. detour cost · currently open${note ? ` · ${note}` : ''}`
      : 'Detour cost not estimated · currently open';
  return {
    ic: 'split',
    l: 'Open deviations',
    v: open.count ?? '—',
    s: open.count == null ? NOT_LOADED : costText,
    c: 'var(--tone-bad)',
    tint: 'var(--tone-bad-tint)',
    vc: 'var(--tone-bad)',
  };
}

/**
 * The five figures. They do not share one period, so each one says its own: the
 * distance follows the range, overspeed has a shorter limit, deviations are the
 * open ones, and cost and trips are 30 days. A failed read is "—", never a zero.
 */
export default function overviewKpis({
  deviation,
  open,
  overspeed,
  profit,
  utilization,
  vehicles,
  rangeLabel,
  overspeedLabel,
}) {
  const totals = profit?.totals || {};
  const noTrips = !totals.tripCount;
  const noTripsText = profit == null ? NOT_LOADED : 'No detected trips yet';
  const cost = totals.runningCostInr ?? null;
  const perKm = totals.costPerKmInr != null ? `₹${Math.round(totals.costPerKmInr)}/km · ` : '';
  return [
    distanceKpi({ utilization, vehicles, rangeLabel }),
    deviationKpi({ deviation, open }),
    {
      ic: 'gauge',
      l: 'Sustained overspeed',
      v: overspeed == null ? '—' : (overspeed.totals?.eventCount ?? 0),
      s:
        overspeed == null
          ? NOT_LOADED
          : `over ${OS_THRESHOLD} km/h for ${OS_MIN_MIN}+ min · last ${overspeedLabel}`,
      c: 'var(--tone-warn)',
      tint: 'var(--tone-warn-tint)',
      vc: 'var(--tone-warn)',
    },
    {
      ic: 'trend',
      l: 'Running cost',
      v: cost != null ? inrK(cost) : '—',
      s: cost != null ? `${perKm}last 30 days` : noTrips ? noTripsText : 'Cost not priced yet',
      c: 'var(--tone-warn)',
      tint: 'var(--tone-warn-tint)',
    },
    {
      ic: 'route',
      l: 'Detected trips',
      v: noTrips ? '—' : totals.tripCount,
      s: noTrips ? noTripsText : `${totals.economicsTripCount ?? 0} priced · last 30 days`,
      c: 'var(--tone-info)',
      tint: 'var(--tone-info-tint)',
    },
  ];
}
