import ProviderMark from './ProviderMark.jsx';
import {
  linkedByText,
  wheelseyeAccountTitle,
  wheelseyeActionNote,
  wheelseyeBadge,
} from '../pages/Settings/wheelseyeAccountsModel.js';
import { timeAgo } from '../utils/formatters';

const CHIP_TONE = { ok: 'ok', warn: 'warn', crit: 'crit', grey: 'info' };

/**
 * The WheelsEye part of the Fleet connections panel: every WheelsEye account
 * of the org, whoever linked it. Data comes from the panel; this lays it out.
 * @param {{ rows: object[]|null, loading: boolean, failed: boolean }} props
 */
export default function FleetConnectionsWheelseye({ rows, loading, failed }) {
  const list = rows || [];

  let body;
  if (!rows && loading) {
    body = <p className="fleet-section-note">Checking WheelsEye…</p>;
  } else if (!rows && failed) {
    body = (
      <p className="fleet-section-note">
        Couldn&apos;t check WheelsEye right now. Press Check again in a moment.
      </p>
    );
  } else if (!list.length) {
    body = (
      <p className="fleet-section-empty">
        No WheelsEye account is connected yet. Open WheelsEye in Chrome with the GNB Edge extension
        on and sign in; it connects by itself.
      </p>
    );
  } else {
    body = list.map((row) => {
      const badge = wheelseyeBadge(row);
      const who = linkedByText(row);
      return (
        <article key={row.accountId} className="fleet-account">
          <header className="fleet-account-head">
            <div className="min-w-0">
              <h4 className="fleet-account-name">{wheelseyeAccountTitle(row)}</h4>
              <p className="fleet-account-sub">
                {row.vehicleCount ?? 0} {row.vehicleCount === 1 ? 'vehicle' : 'vehicles'}
                {' · '}
                {row.lastDataAt ? `data ${timeAgo(row.lastDataAt)}` : 'waiting for first data'}
                {who ? ` · ${who}` : ''}
              </p>
            </div>
            <span className={`fleet-link-chip fleet-link-chip--${CHIP_TONE[badge.tone] || 'info'}`}>
              {badge.label}
            </span>
          </header>
          <p className="fleet-account-note">{wheelseyeActionNote(row)}</p>
        </article>
      );
    });
  }

  return (
    <section className="fleet-section" aria-labelledby="fleet-section-wheelseye">
      <header className="fleet-section-head">
        <ProviderMark provider="wheelseye" />
        <h3 id="fleet-section-wheelseye">WheelsEye</h3>
      </header>
      {body}
    </section>
  );
}
