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
  KM,
  rowView,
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
        listed under Loss lanes, not netted off here. Rupees price every trip on its own truck —
        extra km ÷ that truck’s own measured km/L × what that truck actually paid per litre — and the
        rows add their trips up. Nothing here is priced on an org median; a trip that cannot be
        worked out is counted with its reason instead of being filled in.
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
                  return (
                    <tr key={row.group}>
                      <th>
                        {v.label}
                        {v.unpricedTrips ? (
                          <div className="sap-warn" title={row.noMoneyReason || ''}>
                            {v.unpricedTrips} of {v.trips} trips could not be priced ({KM(v.unpricedKm)})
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
        A route whose SAP pays less than the shortest road that pair of places forces a truck to
        drive. The km are that gap per trip, over the trips that ran it in this window. The rupees
        price every one of those trips on its own truck — its own measured km/L and its own fill rate
        — and add them up, so a figure here is never one truck’s rate stretched over another’s.
      </p>
      <SapRequestState query={q}>
        {rows.length === 0 ? (
          <EmptyState
            title="No route is being paid short"
            hint="A route appears here once a road km is known for its pair of places and that road is longer than the SAP pays for. Road km are measured by the nightly SAP job, then check back."
          />
        ) : (
          <div className="sap-scroll">
            <table>
              <thead>
                <tr>
                  <th>Lane</th>
                  <th>Trips</th>
                  <th>Short km / trip</th>
                  <th>Short km in window</th>
                  <th>Litres in window</th>
                  <th>₹ in window</th>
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
                      <td className="num">{v.kmTotalText}</td>
                      <td className="num">{v.litresText}</td>
                      <td className="num">{v.totalText}</td>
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
            ? `${priced.length} of ${rows.length} priced. Each total is the sum over the trips on that route, each priced on its own truck; a trip whose truck has no measured km/L is left out and counted, never averaged in.`
            : 'None of these can be priced yet — the trucks that ran them have no measured km/L on record.'}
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
      footer="SAP km is BD’s contract value: nothing on this page edits it. Each trip is reported against the one value the resolver applied to the route it ran, and no two values are ever averaged."
    >
      {tab === 'performance' ? <PerformanceTab /> : null}
      {tab === 'loss' ? <LossTab /> : null}
      {tab === 'review' ? <SapMatchReview /> : null}
      {tab === 'master' ? <CustomerMasterTab /> : null}
      {tab === 'settings' ? <SapSettings /> : null}
    </PageShell>
  );
}