import { Link } from 'react-router-dom';
import { ArrowRight, Radio } from 'lucide-react';
import useApi from '../../hooks/useApi';
import { listAccounts } from '../Profile/FleetEdgeAccountService';
import { formatNum, formatPct } from '../../utils/formatters';
import { Card, SectionHead, Skeleton } from './settingsAtoms';
import { useFleetLink } from '../../contexts/fleetLinkContext';
import { linkForAccount, linkStatus, needsAction } from '../../lib/fleetLink';
import { coverageNumbers } from '../FleetCoverage/coverageModel.js';
import { IalertAccountsCard } from './settingsIalert.jsx';

const STATUS = {
  ACTIVE: { label: 'Active', tone: 'ok' },
  DISABLED: { label: 'Disabled', tone: 'muted' },
  AUTH_FAILED: { label: 'Login failed', tone: 'bad' },
};

const plural = (n, one, many) => (n === 1 ? one : many);

const NO_FEED_HINT =
  'Connect FleetEdge from the GNB Edge Chrome extension and its vehicles appear here.';

function FleetEdgeAccounts() {
  const { data, loading, error } = useApi((signal) => listAccounts({ signal }), []);
  const { index: linkIndex, openPanel } = useFleetLink();
  const accounts = data || [];

  return (
    <Card
      title="FleetEdge accounts"
      aside={
        <Link to="/settings/fleetedge-accounts" className="stx-link">
          Manage accounts
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
      flush
    >
      {loading && !data ? (
        <Skeleton rows={2} />
      ) : error && !data ? (
        <p className="stx-inline-error">Could not load FleetEdge accounts.</p>
      ) : accounts.length === 0 ? (
        <div className="stx-empty">
          <Radio size={20} aria-hidden="true" />
          <p className="stx-empty-title">No FleetEdge account connected</p>
          <p className="stx-empty-hint">{NO_FEED_HINT}</p>
        </div>
      ) : (
        <ul className="stx-rows">
          {accounts.map((a) => {
            const st = STATUS[a.status] || STATUS.DISABLED;
            const link = linkForAccount(linkIndex, a._id);
            return (
              <li key={a._id} className="stx-row">
                <span className="stx-row-icon" aria-hidden="true">
                  <Radio size={16} />
                </span>
                <div className="stx-row-main">
                  <div className="stx-row-title">
                    <span className="stx-row-name">{a.friendlyName || a.externalAccountId}</span>
                  </div>
                  <p className="stx-row-sub">
                    {formatNum(a.vehicleCount ?? 0)} {plural(a.vehicleCount, 'vehicle', 'vehicles')}
                    {a.friendlyName && !a.friendlyName.includes(a.externalAccountId) ? (
                      <span className="stx-mono"> · {a.externalAccountId}</span>
                    ) : null}
                  </p>
                </div>
                {needsAction(link) ? (
                  <button
                    type="button"
                    className={`stx-status stx-status--${linkStatus(link).tone === 'crit' ? 'bad' : 'warn'}`}
                    title="See how to reconnect this FleetEdge account"
                    onClick={() => openPanel(a._id)}
                  >
                    {linkStatus(link).label} · Reconnect
                  </button>
                ) : (
                  <span className={`stx-status stx-status--${st.tone}`}>{st.label}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="stx-stat">
      <span className="stx-stat-label">{label}</span>
      <span className={`stx-stat-value${tone ? ` stx-stat-value--${tone}` : ''}`}>{value}</span>
    </div>
  );
}

/** What the owner should know first, in one line. */
function CoverageVerdict({ numbers }) {
  const { notInFleet, inFleetNoGps } = numbers;
  if (notInFleet > 0) {
    const them = plural(notInFleet, 'it', 'them');
    return (
      <p className="stx-callout stx-callout--warn">
        <strong>
          {formatNum(notInFleet)}{' '}
          {plural(
            notInFleet,
            "truck on your GPS accounts isn't",
            "trucks on your GPS accounts aren't",
          )}{' '}
          in your fleet.
        </strong>{' '}
        Mileage, trips and alerts can&apos;t see {them} until you add {them}.
      </p>
    );
  }
  if (inFleetNoGps > 0) {
    return (
      <p className="stx-callout">
        Every truck on your GPS accounts is in your fleet. {formatNum(inFleetNoGps)}{' '}
        {plural(inFleetNoGps, 'truck in your fleet has', 'trucks in your fleet have')} no GPS.
      </p>
    );
  }
  if (notInFleet == null) return null;
  return (
    <p className="stx-callout stx-callout--ok">Every truck in your fleet is on a GPS account.</p>
  );
}

/** `coverage` is the page's GET /api/fleet-coverage, shared with the nav badge. */
function Coverage({ coverage }) {
  const { data, loading, error } = coverage;
  const numbers = coverageNumbers(data);
  const { reportingNow, notInFleet, inFleetNoGps, coveragePct } = numbers;
  const known = (value) => (value == null ? '—' : formatNum(value));

  let body;
  if (loading && !data) body = <Skeleton rows={2} />;
  else if (error && !data) {
    body = <p className="stx-inline-error">Coverage data is unavailable right now.</p>;
  } else if (numbers.onGps === 0) {
    body = <p className="stx-callout">Connect a GPS account and its trucks appear here.</p>;
  } else {
    body = (
      <>
        <div className="stx-stats">
          <Stat label="Reporting now" value={known(reportingNow)} tone="ok" />
          <Stat
            label="Not in your fleet yet"
            value={known(notInFleet)}
            tone={notInFleet ? 'warn' : null}
          />
          <Stat label="In your fleet, no GPS" value={known(inFleetNoGps)} />
          <Stat label="Coverage" value={coveragePct == null ? '—' : formatPct(coveragePct)} />
        </div>
        <CoverageVerdict numbers={numbers} />
      </>
    );
  }

  return (
    <Card
      title="Fleet data coverage"
      aside={
        <Link to="/fleet-coverage" className="stx-link">
          {notInFleet > 0 ? 'Review and add vehicles' : 'See all trucks'}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      <p className="stx-card-lead">
        The trucks your GPS accounts list, compared with the trucks in your fleet.
      </p>
      {body}
    </Card>
  );
}

export function FleetDataSettings({ showAccounts, coverage }) {
  return (
    <>
      <SectionHead
        id="stx-sec-fleet-data"
        title="Fleet data"
        desc="Where your trucks' GPS and engine data comes from, and which trucks it covers."
      />
      {showAccounts ? <FleetEdgeAccounts /> : null}
      {showAccounts ? <IalertAccountsCard /> : null}
      {coverage ? <Coverage coverage={coverage} /> : null}
    </>
  );
}
