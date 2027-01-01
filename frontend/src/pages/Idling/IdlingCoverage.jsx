import { hoursLabel } from '../PlaceHub/model/placeLabels';
import {
  engineMeasured,
  keyOnTitle,
  measuredNote,
  notMeasuredLines,
} from './idlingCoverageModel.js';
import { overLimitText, shortStopsText } from './idlingText.js';
import KeyOnTrucks from './KeyOnTrucks.jsx';

/** What the excess figures cover, and every kind of idling they leave out. */
export default function IdlingCoverage({ totals, limitMin, keyOn = null, measured = null }) {
  const shortStops = shortStopsText({
    hours: totals.shortHours,
    stops: totals.shortEvents,
    rupees: totals.shortRupees,
    unpricedHours: totals.shortUnpricedHours,
    limitMin,
  });
  const keyOnLine = keyOnTitle(totals);
  const note = measuredNote(measured);
  const missing = notMeasuredLines(measured);
  return (
    <div className="idle-cost-coverage" role="status">
      {engineMeasured(measured, totals) ? (
        <p>
          Cost covers {hoursLabel(Math.max(0, (totals.hours || 0) - (totals.unpricedHours || 0)))}{' '}
          of {hoursLabel(totals.hours)} in {overLimitText(limitMin)} ·{' '}
          {hoursLabel(totals.unpricedHours || 0)} unpriced
          {totals.partial ? ' · Cost is a partial total.' : ''}
        </p>
      ) : (
        <p>Not measured: no GPS box here says if the engine runs.</p>
      )}
      {shortStops && totals.shortEvents > 0 ? <p>{shortStops}</p> : null}
      {keyOnLine ? (
        <details>
          <summary>{keyOnLine}</summary>
          <p>
            The key was on, but the engine may have been off. That is why this time is not in the
            idle cost.
            {totals.unpricedIgnitionHours > 0
              ? ` ${hoursLabel(totals.unpricedIgnitionHours)} have no known idle burn, so no cost.`
              : ''}
          </p>
          {keyOn?.trucks?.length ? <KeyOnTrucks trucks={keyOn.trucks} limitMin={limitMin} /> : null}
        </details>
      ) : null}
      {totals.unverifiedHours > 0 ? (
        <p>Unverified stop time: {hoursLabel(totals.unverifiedHours)}. No fuel cost calculated.</p>
      ) : null}
      {note || missing.length ? (
        <details>
          <summary>{note || 'Trucks with a signal problem'}</summary>
          {measured?.keyOnTrucks > 0 ? (
            <p>
              Only the key signal: {measured.keyOnTrucks}{' '}
              {measured.keyOnTrucks === 1 ? 'truck' : 'trucks'}. Their time is under “Key on while
              standing”.
            </p>
          ) : null}
          {missing.map((line) => (
            <p key={line.text}>
              {line.text}: {line.plates.join(', ')}
            </p>
          ))}
        </details>
      ) : null}
    </div>
  );
}
