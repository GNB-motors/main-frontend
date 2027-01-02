import { Link } from 'react-router-dom';
import { formatDocumentExpiry, paperStatus } from '../Profile/vehicleDashboardLogic';
import { LICENCE_COL } from './truckStatus';

const BUTTON = 'v-dash-action-btn v-dash-action-btn--secondary';

const Pill = ({ tone, children }) => (
  <span
    className={`v-dash-card-status v-dash-card-status--${tone === 'critical' ? 'warning' : tone}`}
  >
    {children}
  </span>
);

/** Whether the truck is OK to run, and if not, which papers say so. */
export function TruckStatusCard({ compliance }) {
  return (
    <section className="v-dash-employee-paper" aria-label="Truck status">
      <div className="v-dash-doc-card-top">
        <span className="v-dash-doc-card-title">Truck status</span>
        <Pill tone={compliance.tone}>{compliance.label}</Pill>
      </div>
      {compliance.reasons.length > 0 && (
        <ul className="v-dash-reasons">
          {compliance.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The driver linked to the truck today, with the state of their licence. */
export function TruckDriverCard({ driver, licence }) {
  if (!driver) {
    return (
      <section className="v-dash-employee-paper" aria-label="Driver">
        <span className="v-dash-doc-card-title">
          {driver === null ? 'No driver linked' : 'The driver could not be loaded'}
        </span>
        {driver === null && (
          <>
            <p className="v-dash-doc-card-date">
              Link a driver to see their licence here and in the truck status.
            </p>
            <div className="v-dash-employee-paper__actions">
              <Link className={BUTTON} to="/drivers">
                Link a driver
              </Link>
            </div>
          </>
        )}
      </section>
    );
  }
  const { bucket, label, tone } = paperStatus(licence);
  const expiry = formatDocumentExpiry(licence?.expiryDate);
  const facts = [
    expiry
      ? `Licence ${bucket === 'expired' ? 'expired on' : 'valid till'} ${expiry}`
      : LICENCE_COL.fullLabel,
    licence?.numberEnding && `number ends in ${licence.numberEnding}`,
  ].filter(Boolean);
  return (
    <section className="v-dash-employee-paper" aria-label="Driver">
      <div className="v-dash-doc-card-top">
        <span className="v-dash-employee" title={driver.name || undefined}>
          {driver.name || 'Name not recorded'}
        </span>
        <Pill tone={tone}>{label}</Pill>
      </div>
      <p className="v-dash-doc-card-date">{facts.join(' · ')}</p>
      <div className="v-dash-employee-paper__actions">
        <Link
          className={BUTTON}
          to={`/compliance?tab=employees&employee=${encodeURIComponent(driver.id)}`}
        >
          Open licence
        </Link>
      </div>
    </section>
  );
}
