import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import PageShell from '../../components/ui/PageShell';
import EmptyState from '../../components/cluster/EmptyState';
import { MileageRollupService } from '../../services/MileageRollupService';
import {
  DEFAULT_WINDOW_DAYS,
  UNIT,
  WINDOW_CHOICES,
  fleetCards,
  gateNote,
  groupRows,
  truckRows,
} from './mileageRollupView';
import './MileageRollupPage.css';

/**
 * MileageRollupPage — the one fleet-mileage surface (plan item 10, task C2).
 *
 * The headline is km per LITRE: Σ km ÷ Σ litres over completed fill-to-full
 * cycles. This page used to headline km/DAY, which rewarded a truck that parks
 * and was never what the column said.
 *
 * Three things are deliberately on screen at once, and none of them can be
 * collapsed into the others:
 *   - the billed km/L and the telemetry km/L, side by side, plus their difference;
 *   - each figure's km and litres, because a ratio with no weight behind it is
 *     not arguable and unarguable numbers are what this programme is removing;
 *   - the duty-group split, so a quarry tipper is never ranked against a
 *     highway tractor.
 */
const TONE = {
  ok: { color: 'var(--ds-ink)' },
  withheld: { color: 'var(--ds-ink3)' },
  'no-data': { color: 'var(--ds-disabled-ink)' },
};

/**
 * A cell prints either the ratio or a dash with the reason in the tooltip. A dash
 * is never quietly filled in from the other side.
 */
function CellValue({ cell }) {
  if (cell.state === 'ok') {
    return (
      <span className="mr-value" style={TONE.ok}>
        {cell.value}
      </span>
    );
  }
  return (
    <span className="mr-value" style={{ ...TONE[cell.state], fontStyle: 'italic' }} title={cell.detail}>
      {cell.value}
    </span>
  );
}

export default function MileageRollupPage() {
  const [params, setParams] = useSearchParams();
  const [rollup, setRollup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const days = Number(params.get('days')) || DEFAULT_WINDOW_DAYS;

  const load = useCallback(
    (signal) => {
      setLoading(true);
      setError(null);
      MileageRollupService.getRollup({ days, signal })
        .then((data) => setRollup(data))
        .catch((err) => {
          if (err?.code === 'ERR_CANCELED') return;
          setError(err?.message || 'Could not load the mileage rollup.');
        })
        .finally(() => setLoading(false));
    },
    [days],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const chooseWindow = (next) => setParams({ days: String(next) }, { replace: true });
  const rows = truckRows(rollup);
  const cards = fleetCards(rollup);
  const groups = groupRows(rollup);
  const needle = search.trim().toUpperCase();
  const visible = needle ? rows.filter((r) => r.registrationNumber.includes(needle)) : rows;

  return (
    <PageShell
      title="Average mileage"
      subtitle={`Kilometres per litre (${UNIT}), from completed fill-to-fill cycles. Σ km ÷ Σ litres over the window — never the average of each truck's ${UNIT}, and never km per day.`}
      actions={
        <button
          type="button"
          className="pshell-btn"
          onClick={() => load()}
          disabled={loading}
          aria-label="Refresh the mileage rollup"
        >
          <RefreshCw size={15} aria-hidden /> {loading ? 'Loading…' : 'Refresh'}
        </button>
      }
      filters={
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-tabs" role="tablist" aria-label="Window">
            {WINDOW_CHOICES.map((w) => (
              <button
                key={w.days}
                type="button"
                role="tab"
                aria-selected={w.days === days}
                className="mr-tab"
                onClick={() => chooseWindow(w.days)}
              >
                {w.label}
              </button>
            ))}
          </div>
          <label className="mr-search">
            <span className="sr-only">Filter by truck number</span>
            <input
              type="search"
              value={search}
              placeholder="Truck number"
              aria-label="Filter by truck number"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
      }
    >
      <div className="mr-wrap">
        <div className="mr-cards">
          {cards.map((c) => (
            <div key={c.key} className="mr-card">
              <div className="mr-card-label">{c.label}</div>
              <div className="mr-card-value">
                <CellValue cell={c.cell} />
              </div>
              {c.cell.detail ? <div className="mr-card-detail">{c.cell.detail}</div> : null}
              <div className="mr-card-note">{c.note}</div>
            </div>
          ))}
        </div>

        {groups.some((g) => g.note) ? (
          <table className="mr-table mr-groups">
            <caption className="sr-only">Billed efficiency by learned duty group</caption>
            <thead>
              <tr>
                <th scope="col">Duty group</th>
                <th scope="col">{UNIT}</th>
                <th scope="col">What it is standing on</th>
                <th scope="col">Trucks published</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.key}>
                  <th scope="row">{g.label}</th>
                  <td>
                    <CellValue cell={{ state: g.kmPerL === '—' ? 'no-data' : 'ok', value: g.kmPerL }} />
                  </td>
                  <td>
                    <span className="mr-cell-note">{g.coverage}</span>
                  </td>
                  <td>{g.vehicles}</td>
                  <td>
                    <span className="mr-cell-note" style={{ fontStyle: g.ranked ? 'normal' : 'italic' }}>
                      {g.note}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}

        {rollup ? <p className="mr-footnote">{gateNote(rollup)}</p> : null}

        {error ? (
          <EmptyState
            title="The rollup could not be read"
            hint={`The fleet's ${UNIT} is written once a night and read from here. Nothing was returned this time, so no number is shown rather than a stale one.`}
            action={
              <button type="button" className="pshell-btn" onClick={() => load()}>
                Try again
              </button>
            }
          />
        ) : loading && !rollup ? (
          <EmptyState
            title="Reading the rollup"
            hint={`Every truck's completed fill-to-fill cycles over the window you picked.`}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No completed fuel cycle in this window"
            hint={`This page fills with one row per truck the moment the nightly sweep finds completed fill-to-fill cycles for it. Until then there is no ${UNIT} to show — and an empty window is not a zero.`}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No truck matches that number"
            hint={`Nothing in this ${days}-day window contains "${needle}".`}
            action={
              <button type="button" className="pshell-btn" onClick={() => setSearch('')}>
                Clear filter
              </button>
            }
          />
        ) : (
          <div className="mr-table-scroll">
            <table className="mr-table">
              <thead>
                <tr>
                  <th scope="col">Truck</th>
                  <th scope="col">Duty group</th>
                  <th scope="col">
                    Billed {UNIT}
                    <span className="mr-th-note">Σ km ÷ Σ litres over completed cycles</span>
                  </th>
                  <th scope="col">
                    ECU {UNIT}
                    <span className="mr-th-note">Telemetry over the same cycle spans</span>
                  </th>
                  <th scope="col">Against its own expected</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">
                      <Link to={`/vehicles/${encodeURIComponent(row.registrationNumber)}`}>
                        {row.registrationNumber}
                      </Link>
                      {row.model ? <span className="mr-cell-note">{row.model}</span> : null}
                    </th>
                    <td>
                      <span className="mr-cell-note">
                        {row.dutyGroup === 1 ? 'Long-haul' : 'Short-haul'}
                        {row.rank != null ? ` · #${row.rank}` : ''}
                      </span>
                    </td>
                    <td>
                      <CellValue cell={row.cell} />
                      <span className="mr-cell-note">{row.cell.detail}</span>
                    </td>
                    <td>
                      <span className="mr-cell-note">
                        {row.withheld ? 'Not published — not enough evidence' : 'Cross-check over the matched spans'}
                      </span>
                    </td>
                    <td>
                      <span className="mr-cell-note" style={{ fontStyle: row.variance ? 'normal' : 'italic' }}>
                        {row.variance ?? 'No expected value yet'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageShell>
  );
}