import { hoursLabel } from '../PlaceHub/model/placeLabels';
import {
  engineMeasured,
  keyOnTitle,
  measuredNote,
  notMeasuredLines,
} from './idlingCoverageModel.js';
import { overLimitText, shortStopsText } from './idlingText.js';
import KeyOnTrucks from './KeyOnTrucks.jsx';
import CoverageDetails from '../../components/CoverageDetails.jsx';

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
  const noGps = measured?.notMeasured?.filter((truck) => truck.reason === 'NO_DATA').length || 0;
  const warnings = [
    !engineMeasured(measured, totals) ? 'Engine running is not measured' : null,
    totals.unpricedHours > 0 ? `${hoursLabel(totals.unpricedHours)} unpriced` : null,
    totals.partial && !(totals.unpricedHours > 0) ? 'Cost is a partial total' : null,
    noGps ? `${noGps} ${noGps === 1 ? 'truck has' : 'trucks have'} no GPS data` : null,
  ].filter(Boolean);
  return (
    <CoverageDetails
      className="idle-cost-coverage"
      label={`Excess: ${overLimitText(limitMin)}`}
      warning={warnings.join(' · ')}
    >
      <section className="coverage-details-row">
        <h4>Cost coverage</h4>
        <div>
          {engineMeasured(measured, totals) ? (
            <p>
              Cost covers{' '}
              {hoursLabel(Math.max(0, (totals.hours || 0) - (totals.unpricedHours || 0)))} of{' '}
              {hoursLabel(totals.hours)} in {overLimitText(limitMin)} ·{' '}
              {hoursLabel(totals.unpricedHours || 0)} unpriced
              {totals.partial ? ' · Cost is a partial total.' : ''}
            </p>
          ) : (
            <p>Not measured: no GPS box here says if the engine runs.</p>
          )}
        </div>
      </section>
      {shortStops && totals.shortEvents > 0 ? (
        <section className="coverage-details-row">
          <h4>Short stops</h4>
          <div>
            <p>{shortStops}</p>
          </div>
        </section>
      ) : null}
      {keyOnLine ? (
        <section className="coverage-details-row">
          <h4>Key on while standing</h4>
          <div>
            <details>
              <summary>{keyOnLine}</summary>
              <p>
                The key was on, but the engine may have been off. That is why this time is not in
                the idle cost.
                {totals.unpricedIgnitionHours > 0
                  ? ` ${hoursLabel(totals.unpricedIgnitionHours)} have no known idle burn, so no cost.`
                  : ''}
              </p>
              {keyOn?.trucks?.length ? (
                <KeyOnTrucks trucks={keyOn.trucks} limitMin={limitMin} />
              ) : null}
            </details>
          </div>
        </section>
      ) : null}
      {totals.unverifiedHours > 0 ? (
        <section className="coverage-details-row">
          <h4>Unverified stop time</h4>
          <div>
            <p>
              Unverified stop time: {hoursLabel(totals.unverifiedHours)}. No fuel cost calculated.
            </p>
          </div>
        </section>
      ) : null}
      {note || missing.length ? (
        <section className="coverage-details-row">
          <h4>Engine measurement</h4>
          <div>
            {note ? <p>{note}</p> : null}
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
          </div>
        </section>
      ) : null}
    </CoverageDetails>
  );
}
