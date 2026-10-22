import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageShell from '../../components/ui/PageShell';
import EmptyState from '../../components/cluster/EmptyState';
import useApi from '../../hooks/useApi';
import SapService from '../../services/SapService';
import SapMatchReview from './SapMatchReview';
import SapSettings from './SapSettings';
import SapRequestState from './SapRequestState';
import CustomerMasterTab from './CustomerMasterTab';
import {
  GROUPINGS,
  TABS,
  rowView,
  multiSapNote,
  totalsOf,
  lossLaneView,
  byLoss,
} from './sapPerformanceModel';
import './Sap.css';

/** ?tab=... so a shared link opens the same tab and a refresh keeps it. */
const DEFAULT_TAB = 'performance';

function MoneyCell({ view }) {
  return (
    <>
      <div className={view.tone === 'money' ? 'sap-money' : 'sap-muted'}>{view.text}</div>
      {view.note ? <div className="sap-muted">{view.note}</div> : null}
    </>
  );
}

function PerformanceTab() {
  const [groupBy, setGroupBy] = useState('lane');
  const [range, setRange] = useState('');
  const params = {
    groupBy,
    ...(range
      ? {
          from: new Date(`${range}T00:00:00`).toISOString(),
          to: new Date(`${range}T23:59:59`).toISOString(),
        }
      : {}),
  };
  const q = useApi((signal) => SapService.performance(params, { signal }), [
    groupBy,
    range,
  ]);
  const rows = q.data?.rows || [];
  const totals = totalsOf(rows);
  return (
    <div className="sap-stack">
      <div className="sap-row">
        {GROUPINGS.map((g) => (
          <button
            key={g.id}
            type="button"
            className="sap-btn"
            aria-pressed={groupBy === g.id}
            onClick={() => setGroupBy(g.id)}
          >
            {g.label}
          </button>
        ))}
        <label>
          Month
          <input
            className="sap-filter"
            type="month"
            aria-label="Month"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          />
        </label>
      </div>
      <p className="sap-muted">
        Extra km is the km beyond SAP on an over-shoot trip only. A lane that SAP pays short is
        listed under Loss lanes, not netted off here. Rupees are extra km ÷ that truck’s own
        measured km/L × what it actually paid per litre; where a figure is an org median or cannot
        be worked out, the row says so instead of showing a number.
      </p>
      <SapRequestState query={q}>
        {rows.length === 0 ? (
          <EmptyState
            title="No SAP-matched trips in this window"
            hint="This table ranks lanes, trucks and drivers by the km they ran beyond the SAP lane km. It is empty until a trip matches a lane on the SAP sheet — upload the sheet on the Settings tab, then link the plant and drop places on the Link places tab."
          />
        ) : (
          <div className="sap-scroll">
            <table>
              <thead>
                <tr>
                  <th>Lane / truck</th>
                  <th>Trips</th>
                  <th>Within</th>
                  <th>Over</th>
                  <th>Under</th>
                  <th>Extra km</th>
                  <th>Saved km</th>
                  <th>Cost of the extra km</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const v = rowView(row);
                  const note = multiSapNote(row);
                  return (
                    <tr key={row.group}>
                      <th>
                        {v.label}
                        {note ? (
                          <div className="sap-warn" title={note}>
                            {v.multiSapTrips} trips on a multi-km lane
                          </div>
                        ) : null}
                      </th>
                      <td className="num">{v.trips}</td>
                      <td className="num">{v.verdicts.within}</td>
                      <td className="num">{v.verdicts.over}</td>
                      <td className="num">{v.verdicts.under}</td>
                      <td className="num">{v.extraKmText}</td>
                      <td className="num">{v.savedKmText}</td>
                      <td>
                        <MoneyCell view={v.cost} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SapRequestState>
      <p className="sap-muted">{totals.text}</p>
    </div>
  );
}

function LossTab() {
  const q = useApi((signal) => SapService.lossLanes({}, { signal }), []);
  const rows = [...(q.data?.rows || [])].sort(byLoss);
  const priced = rows.filter((r) => lossLaneView(r).priced);
  return (
    <div className="sap-stack">
      <p className="sap-muted">
        A lane SAP pays less than the truck physically has to drive. The km come from the shared lane
        table; the rupees divide them by the org’s median measured km/L — a lane is not a truck, so
        this is an order-of-magnitude figure to take to the customer, not an invoice.
      </p>
      <SapRequestState query={q}>
        {rows.length === 0 ? (
          <EmptyState
            title="No lane is being paid short"
            hint="A lane appears here once the lane table has measured km for a lane whose SAP km is below the shortest route the truck can drive. Measure lanes by running the nightly lane rebuild, then check back."
          />
        ) : (
          <div className="sap-scroll">
            <table>
              <thead>
                <tr>
                  <th>Lane</th>
                  <th>Trips</th>
                  <th>Short km / trip</th>
                  <th>Short km / month</th>
                  <th>₹ / trip</th>
                  <th>₹ / month</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const v = lossLaneView(row);
                  return (
                    <tr key={row.lane}>
                      <th>{v.lane}</th>
                      <td className="num">{v.trips}</td>
                      <td className="num">{v.kmPerTripText}</td>
                      <td className="num">{v.kmPerMonthText}</td>
                      <td className="num">{v.perTripText}</td>
                      <td className="num">{v.perMonthText}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SapRequestState>
      {rows.length ? (
        <p className="sap-muted">
          {priced.length
            ? `${priced.length} of ${rows.length} priced. The rest need a measured km/L for this org before any of them can be put in front of a customer.`
            : 'None of these can be priced yet — the org has no measured km/L on record.'}
        </p>
      ) : null}
    </div>
  );
}

export default function SapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') || DEFAULT_TAB;
  const tab = TABS.some((t) => t.id === requested) ? requested : DEFAULT_TAB;
  const setTab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', id);
    setSearchParams(next, { replace: true });
  };
  return (
    <PageShell
      title="SAP"
      subtitle="What the plant pays per lane, against what the truck actually ran."
      filters={
        <div className="sap-row" role="tablist" aria-label="SAP sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              className="sap-btn"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
      footer="SAP km is BD’s contract value: nothing on this page edits it, and a lane with several values shows every one of them with the one the verdict used."
    >
      {tab === 'performance' ? <PerformanceTab /> : null}
      {tab === 'loss' ? <LossTab /> : null}
      {tab === 'review' ? <SapMatchReview /> : null}
      {tab === 'master' ? <CustomerMasterTab /> : null}
      {tab === 'settings' ? <SapSettings /> : null}
    </PageShell>
  );
}