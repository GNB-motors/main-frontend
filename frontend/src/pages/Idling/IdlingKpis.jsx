import { inr, num } from '@/utils/formatMoney';
import { hoursLabel } from '../PlaceHub/model/placeLabels';
import { overLimitText } from './idlingText.js';

const share = (v) => `${Math.round(v * 100)}%`;

/** The four headline cards. "Not measured" stands where no engine reading exists. */
export default function IdlingKpis({ totals, limitMin, duration, measured, note, idlingNow }) {
  const { excessShare } = duration;
  return (
    <section className="idle-ml-kpis" aria-label="Idling summary">
      <div className="idle-ml-kpi">
        <div className="idle-ml-kpi-head">
          <span className="idle-ml-kpi-label">Excess idle time</span>
        </div>
        <div className="idle-ml-kpi-valrow">
          <strong className="idle-ml-kpi-val">
            {measured ? hoursLabel(totals.hours) : 'Not measured'}
          </strong>
          {measured ? <span className="idle-ml-kpi-unit">engine-on</span> : null}
        </div>
        <small className="idle-ml-kpi-note">
          {note || `In ${overLimitText(limitMin)}, refuelling not counted`}
        </small>
      </div>

      <div className="idle-ml-kpi">
        <div className="idle-ml-kpi-head">
          <span className="idle-ml-kpi-label">Excess idle cost</span>
        </div>
        <div className="idle-ml-kpi-valrow">
          <strong className="idle-ml-kpi-val">
            {!measured
              ? 'Not measured'
              : totals.excessRupees != null
                ? inr(totals.excessRupees)
                : 'Unpriced'}
          </strong>
          {measured ? <span className="idle-ml-kpi-unit">estimated</span> : null}
        </div>
        <small className="idle-ml-kpi-note">
          {totals.partial
            ? 'Partial total: some excess idle hours remain unpriced'
            : 'Diesel burned in excess idling in this period'}
        </small>
      </div>

      <div className="idle-ml-kpi">
        <div className="idle-ml-kpi-head">
          <span className="idle-ml-kpi-label">Idling spots</span>
        </div>
        <div className="idle-ml-kpi-valrow">
          <strong className="idle-ml-kpi-val">{num(totals.spots)}</strong>
          <span className="idle-ml-kpi-unit">
            {excessShare == null ? 'Duration split unavailable' : `${share(excessShare)} excess`}
          </span>
        </div>
        {excessShare != null ? (
          <span className="idle-ml-kpi-bar" aria-hidden="true">
            <span className="idle-ml-kpi-bar-excess" style={{ width: share(excessShare) }} />
            <span
              className="idle-ml-kpi-bar-rest"
              style={{ width: share(duration.shortShare + duration.normalShare) }}
            />
          </span>
        ) : null}
        <small className="idle-ml-kpi-note">
          Distinct places where trucks idled, short stops included
        </small>
      </div>

      <div className="idle-ml-kpi">
        <div className="idle-ml-kpi-head">
          <span className="idle-ml-kpi-label">Trucks idling</span>
          {idlingNow ? (
            <span className="idle-ml-kpi-alert">{`${idlingNow} idling now`}</span>
          ) : null}
        </div>
        <div className="idle-ml-kpi-valrow">
          <strong className="idle-ml-kpi-val">{num(totals.trucks)}</strong>
          <span className="idle-ml-kpi-unit">trucks</span>
        </div>
        <small className="idle-ml-kpi-note">Vehicles with at least one idle in this period</small>
      </div>
    </section>
  );
}
