import { inr } from '@/utils/formatMoney';
import { hoursLabel } from '../PlaceHub/model/placeLabels';
import { overLimitText, shortStopsText } from './idlingText.js';

/** What the excess figures cover, and every kind of idling they leave out. */
export default function IdlingCoverage({ totals, limitMin }) {
  const shortStops = shortStopsText({
    hours: totals.shortHours,
    stops: totals.shortEvents,
    rupees: totals.shortRupees,
    unpricedHours: totals.shortUnpricedHours,
    limitMin,
  });
  return (
    <div className="idle-cost-coverage" role="status">
      <p>
        Cost covers {hoursLabel(Math.max(0, (totals.hours || 0) - (totals.unpricedHours || 0)))} of{' '}
        {hoursLabel(totals.hours)} in {overLimitText(limitMin)} ·{' '}
        {hoursLabel(totals.unpricedHours || 0)} unpriced
        {totals.partial ? ' · Cost is a partial total.' : ''}
      </p>
      {shortStops ? <p>{shortStops}</p> : null}
      {totals.ignitionHours > 0 ? (
        <p>
          Key on: {hoursLabel(totals.ignitionHours)} · Potential cost:{' '}
          {totals.potentialRupees == null ? 'unavailable' : inr(totals.potentialRupees)}. Engine
          running is unconfirmed; shown separately from idle cost.
          {totals.unpricedIgnitionHours > 0
            ? ` ${hoursLabel(totals.unpricedIgnitionHours)} of key-on time remain unpriced.`
            : ''}
        </p>
      ) : null}
      {totals.unverifiedHours > 0 ? (
        <p>Unverified stop time: {hoursLabel(totals.unverifiedHours)}. No fuel cost calculated.</p>
      ) : null}
    </div>
  );
}
