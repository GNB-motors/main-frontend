import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import PageShell from '../../components/ui/PageShell';
import EmptyState from '../../components/cluster/EmptyState';
import { MileageRollupService } from '../../services/MileageRollupService';
import {
  DEFAULT_WINDOW_DAYS,
  SOURCES,
  WINDOW_CHOICES,
  fleetCards,
  gateNote,
  vehicleRows,
} from './mileageRollupView';
import './MileageRollupPage.css';

/**
 * MileageRollupPage — the one fleet-mileage surface (plan item 10, task C2).
 *
 * It shows two numbers per truck because there are two measurements of the
 * same truck: the provider-aware tile feed and the nightly odometer
 * reconciliation. They disagree, that disagreement is the signal, and the page
 * never collapses them into a single "best distance" — see
 * `mileageRollupView` for the wording rules.
 */
const TONE = {
  ok: { color: 'var(--ds-ink)' },
  withheld: { color: 'var(--ds-ink3)' },
  'no-data': { color: 'var(--ds-disabled-ink)' },
};

/**
 * A cell prints either the rate or a dash with the reason in the tooltip. A dash
 * is never quietly filled in from the other source.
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
  const rows = vehicleRows(rollup);
  const cards = fleetCards(rollup);
  const needle = search.trim().toUpperCase();
  const visible = needle ? rows.filter((r) => r.registrationNumber.includes(needle)) : rows;

  return (
    <PageShell
      title="Average mileage"
      subtitle="How far your trucks actually go, from the one rollup. Two measurements, kept apart on purpose — the tile feed and the nightly reconciliation disagree, and that disagreement is worth seeing."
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
              <div className="mr-card-note">{c.note}</div>
            </div>
          ))}
        </div>

        {rollup?.learned ? <p className="mr-footnote">{gateNote(rollup.learned)}</p> : null}

        {error ? (
          <EmptyState
            title="The rollup could not be read"
            hint="The fleet's average mileage is written once a night and read from here. Nothing was returned this time, so no number is shown rather than a stale one."
            action={
              <button type="button" className="pshell-btn" onClick={() => load()}>
                Try again
              </button>
            }
          />
        ) : loading && !rollup ? (
          <EmptyState
            title="Reading the rollup"
            hint="Every truck's measured distance over the window you picked."
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No measured distance in this window"
            hint="This page fills with one row per truck the moment the nightly sweep finds a measured day for it. Until then there is no mileage to show — and an empty window is not a zero."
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
                  {SOURCES.map((s) => (
                    <th key={s.key} scope="col" title={s.note}>
                      {s.label}
                      <span className="mr-th-note">{s.note}</span>
                    </th>
                  ))}
                  <th scope="col">Difference</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">
                      <Link to={`/vehicles/${encodeURIComponent(row.registrationNumber)}`}>
                        {row.registrationNumber}
                      </Link>
                    </th>
                    {SOURCES.map((s) => (
                      <td key={s.key}>
                        <CellValue cell={row[s.key]} />
                        <span className="mr-cell-note">{row[s.key].detail}</span>
                      </td>
                    ))}
                    <td>
                      {row.gap ? (
                        <span className="mr-gap">{row.gap}</span>
                      ) : row.only ? (
                        <span className="mr-cell-note" style={{ fontStyle: 'italic' }}>
                          Only {row.only === 'OURS' ? 'the tile feed' : 'the reconciliation'} has a rate
                          here — the other is not standing in for it.
                        </span>
                      ) : (
                        <span className="mr-cell-note" style={{ fontStyle: 'italic' }}>
                          {row.blankReason}
                        </span>
                      )}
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