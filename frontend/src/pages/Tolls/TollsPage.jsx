import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, RefreshCw, Route, Search, Truck, Users } from 'lucide-react';
import PageShell from '../../components/ui/PageShell';
import ViewKpiBar from '../Mileage/components/ViewKpiBar';
import HubDateBar from '../Mileage/components/HubDateBar';
import { presetRange, rangeLabel } from '../Mileage/mileageDates';
import { useApi } from '../../hooks/useApi';
import TollsService from '../../services/TollsService';
import TollsTable from './TollsTable';
import { inr } from './tollsView';
import {
  PAGE_SIZE,
  TABS,
  vehicleKey,
  crossingRows,
  ledgerRows,
  ledgerSummary,
  filterRows,
  sortRows,
  chartsFor,
} from './tollsWorkspace';
import { tollDateSelection, tollDateParams } from './tollsDates';
import '../Mileage/MileagePage.css';
import '../Mileage/MileageWorkspace.css';
import './TollsPage.css';

const VIEWS = [
  { key: 'crossings', label: 'Crossings', icon: Route },
  { key: 'tolls', label: 'By toll', icon: MapPin },
  { key: 'report', label: 'By truck', icon: Truck },
  { key: 'ranking', label: 'By driver', icon: Users },
  { key: 'plazas', label: 'Plaza master', icon: MapPin },
];
const messageOf = (feed) =>
  feed.error?.name === 'TollsReadError' ? feed.error.message : feed.errorInfo.message;
const EMPTY_ROWS = [];

export default function TollsPage() {
  const [params, setParams] = useSearchParams();
  const [now] = useState(() => new Date());
  const { preset, range } = tollDateSelection(params, now);
  const dates = tollDateParams(range);
  const dateKey = `${range.from}:${range.to}`;
  const tab = TABS.includes(params.get('view')) ? params.get('view') : 'crossings';
  const truckScoped = tab === 'crossings' || tab === 'report' || tab === 'tolls';
  const truck = truckScoped ? params.get('truck') || 'all' : 'all';
  const status = ['Estimate', 'Reconciled', 'Unpriced'].includes(params.get('status'))
    ? params.get('status')
    : 'all';
  const direction = ['ONWARD', 'RETURN', 'UNKNOWN'].includes(params.get('direction'))
    ? params.get('direction')
    : 'all';
  const search = params.get('search') || '';
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: null, order: null });
  const [expanded, setExpanded] = useState(null);
  const [toolbarTarget, setToolbarTarget] = useState(null);

  const crossings = useApi(
    (signal) =>
      TollsService.listAllCrossings(
        { ...dates, ...(truck !== 'all' ? { vehicleId: truck } : {}) },
        signal,
      ),
    [dateKey, truck],
    {
      enabled: tab !== 'tolls',
      scopeKey: `${dateKey}:${truck}`,
      dedupeKey: `tolls:crossings:${dateKey}:${truck}`,
    },
  );
  const byToll = useApi(
    (signal) =>
      TollsService.getPlazaLedger(
        { ...dates, ...(truck !== 'all' ? { vehicleId: truck } : {}) },
        signal,
      ),
    [dateKey, truck],
    {
      enabled: tab === 'tolls',
      scopeKey: `${dateKey}:${truck}`,
      dedupeKey: `tolls:plazas:${dateKey}:${truck}`,
    },
  );
  const report = useApi((signal) => TollsService.getReport(dates, signal), [dateKey], {
    scopeKey: dateKey,
    dedupeKey: `tolls:report:${dateKey}`,
  });
  const tariffs = useApi((signal) => TollsService.listAllPlazas(signal), [], {
    enabled: tab === 'plazas',
    scopeKey: 'tariffs',
    cacheKey: 'tolls:tariffs',
    cacheMs: 60000,
    dedupeKey: 'tolls:tariffs',
  });

  const passes = useMemo(
    () => crossingRows(crossings.error ? [] : crossings.data, report.data),
    [crossings.data, crossings.error, report.data],
  );
  const vehicles = useMemo(
    () => ledgerRows(report.error ? [] : report.data?.vehicles, 'report'),
    [report.data, report.error],
  );
  const drivers = useMemo(
    () => ledgerRows(report.error ? [] : report.data?.drivers, 'ranking'),
    [report.data, report.error],
  );
  const selectedVehicles = useMemo(
    () => (truck === 'all' ? vehicles : vehicles.filter((row) => vehicleKey(row) === truck)),
    [vehicles, truck],
  );
  const summary = useMemo(() => ledgerSummary(selectedVehicles), [selectedVehicles]);
  const plazas = useMemo(
    () =>
      (tariffs.error ? [] : tariffs.data || []).map((row) => ({
        ...row,
        id: row.sourceKey,
        ...Object.fromEntries(
          ['car', 'lcv', 'bus', 'multiaxle', 'axle_4_6', 'axle_7_plus', 'hcm'].map((group) => [
            `rate_${group}`,
            Number.isFinite(row.rates?.[`${group}_single`]) && row.rates[`${group}_single`] > 0
              ? row.rates[`${group}_single`]
              : null,
          ]),
        ),
      })),
    [tariffs.data, tariffs.error],
  );
  const truckOptions = useMemo(() => {
    const options = new Map();
    for (const row of [...vehicles, ...passes])
      if (row.vehicleId)
        options.set(
          String(row.vehicleId),
          row.registrationNumber || 'Vehicle without a registration',
        );
    if (truck !== 'all' && !options.has(truck)) options.set(truck, 'Selected truck (no records)');
    return [...options].sort((a, b) => a[1].localeCompare(b[1]));
  }, [vehicles, passes, truck]);
  const feed =
    tab === 'crossings'
      ? crossings
      : tab === 'tolls'
        ? byToll
        : tab === 'plazas'
          ? tariffs
          : report;
  const source = useMemo(
    () =>
      tab === 'crossings'
        ? passes
        : tab === 'tolls'
          ? byToll.error
            ? EMPTY_ROWS
            : byToll.data?.rows || EMPTY_ROWS
          : tab === 'report'
            ? selectedVehicles
            : tab === 'ranking'
              ? drivers
              : plazas,
    [tab, passes, byToll.error, byToll.data, selectedVehicles, drivers, plazas],
  );
  const filtered = useMemo(
    () =>
      filterRows(
        (tab === 'report' || tab === 'tolls') && status === 'Unpriced'
          ? source.filter((row) => row.unknownPasses > 0)
          : source,
        { search: deferredSearch, ...(tab === 'crossings' ? { status, direction } : {}) },
      ),
    [source, deferredSearch, status, direction, tab],
  );
  const ordered = useMemo(() => sortRows(filtered, sort), [filtered, sort]);
  const pages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
  const visiblePage = Math.min(page, pages);
  const rows = ordered.slice((visiblePage - 1) * PAGE_SIZE, visiblePage * PAGE_SIZE);
  const expandedKeys = useMemo(() => (expanded ? new Set([expanded]) : new Set()), [expanded]);
  const toggle = useCallback(
    (row) => setExpanded((value) => (value === row.id ? null : row.id)),
    [],
  );

  const update = (changes, { replace = false } = {}) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '' || value === 'all') next.delete(key);
      else next.set(key, value);
    }
    setPage(1);
    setExpanded(null);
    setParams(next, { replace });
  };
  const changeTab = (view) => {
    setSort({ key: null, order: null });
    update({
      view: view === 'crossings' ? null : view,
      search: null,
      status: null,
      direction: null,
    });
  };
  const showUnpriced = () => {
    if (tab === 'tolls') {
      update({ status: 'Unpriced', search: null });
      return;
    }
    const hasCrossings = !crossings.error && passes.some((row) => row.status === 'Unpriced');
    setSort({ key: null, order: null });
    update({
      view: !crossings.loading && !hasCrossings && summary.unknownPasses > 0 ? 'report' : null,
      status: 'Unpriced',
      direction: null,
      search: null,
    });
  };
  const refresh = () => {
    if (tab === 'tolls') byToll.refetch();
    else crossings.refetch();
    report.refetch();
    if (tab === 'plazas') tariffs.refetch();
  };
  const pending = (data) => (data.error ? '—' : '…');
  const reportReady =
    tab === 'tolls'
      ? !byToll.loading && !byToll.error && Boolean(byToll.data)
      : !report.loading && !report.error && Boolean(report.data);
  const crossReady =
    tab === 'tolls'
      ? reportReady
      : !crossings.loading && !crossings.error && Boolean(crossings.data);
  const displayedSummary = tab === 'tolls' ? byToll.data?.summary || {} : summary;
  const ledgerFeed = tab === 'tolls' ? byToll : report;
  const crossingFeed = tab === 'tolls' ? byToll : crossings;
  const cardCrossings = tab === 'tolls' ? byToll.data?.summary.crossings : passes.length;
  const tableRows = rows;
  const charts = () => chartsFor(tab, filtered);
  const extraUnknown =
    reportReady && crossReady
      ? Math.max(
          0,
          summary.unknownPasses - passes.filter((row) => row.status === 'Unpriced').length,
        )
      : 0;

  return (
    <PageShell
      className="ui-design mileage-hub-page tolls-hub-page"
      title="Tolls"
      subtitle="Crossings, toll charges and published tariffs in one place."
      actions={
        <button
          type="button"
          className="pshell-btn"
          disabled={
            (tab === 'tolls' ? byToll.loading : crossings.loading) ||
            report.loading ||
            (tab === 'plazas' && tariffs.loading)
          }
          onClick={refresh}
        >
          <RefreshCw size={15} aria-hidden /> Refresh
        </button>
      }
    >
      <div className="mhub">
        <ViewKpiBar
          items={[
            {
              label: 'Toll crossings',
              value: crossReady
                ? cardCrossings.toLocaleString('en-IN')
                : pending(tab === 'tolls' ? byToll : crossings),
              note: crossingFeed.error ? 'Crossings unavailable' : `Detected · ${rangeLabel(range)}`,
              onClick: () => changeTab('crossings'),
            },
            {
              label: 'Known toll amount',
              value: reportReady
                ? displayedSummary.charges
                  ? inr(displayedSummary.knownInr)
                  : '—'
                : pending(tab === 'tolls' ? byToll : report),
              note: ledgerFeed.error
                ? 'Ledger report unavailable'
                : reportReady && !displayedSummary.charges
                  ? 'No recorded charges in this range'
                  : `Estimates + accepted bills${displayedSummary.unknownPasses ? ' · partial total' : ''}`,
              onClick: () => changeTab('report'),
            },
            {
              label: 'Trucks with tolls',
              value: reportReady
                ? (tab === 'tolls'
                    ? displayedSummary.trucks
                    : selectedVehicles.filter((row) => row.vehicleId).length
                  ).toLocaleString('en-IN')
                : pending(tab === 'tolls' ? byToll : report),
              note: ledgerFeed.error ? 'Ledger report unavailable' : 'Trucks with recorded charges',
              onClick: () => changeTab('report'),
            },
            {
              label: 'Unpriced charges',
              value: reportReady
                ? displayedSummary.unknownPasses.toLocaleString('en-IN')
                : pending(tab === 'tolls' ? byToll : report),
              note: ledgerFeed.error
                ? 'Ledger report unavailable'
                : !reportReady
                  ? 'Reading the ledger…'
                  : !displayedSummary.charges
                    ? 'No charges in this range'
                    : displayedSummary.unknownPasses
                      ? 'Amounts still unknown · view charges'
                      : 'All recorded charges have an amount',
              critical: reportReady && displayedSummary.unknownPasses > 0,
              onClick: showUnpriced,
            },
          ]}
        />
        <div className="mhub-navigation">
          <div
            className="mhub-tabs tolls-tabs"
            role="tablist"
            tabIndex={-1}
            aria-label="Toll views"
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              const buttons = [...event.currentTarget.querySelectorAll('[role="tab"]')];
              const index = buttons.indexOf(event.target.closest('[role="tab"]'));
              if (index < 0) return;
              event.preventDefault();
              const target =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? buttons.length - 1
                    : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) %
                      buttons.length;
              buttons[target].focus();
              buttons[target].click();
            }}
          >
            {VIEWS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  id={`tolls-${item.key}`}
                  className="mhub-tab"
                  role="tab"
                  aria-selected={tab === item.key}
                  tabIndex={tab === item.key ? 0 : -1}
                  aria-controls="tolls-workspace"
                  onClick={() => changeTab(item.key)}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
        <section
          id="tolls-workspace"
          role="tabpanel"
          aria-labelledby={`tolls-${tab}`}
          className="mhub-workspace"
        >
          <div className="mhub-filters tolls-filters">
            <HubDateBar
              preset={preset}
              range={range}
              onPreset={(key) => {
                const next = presetRange(key, now);
                update({ dates: key, from: next.from, to: next.to, month: null });
              }}
              onRange={(next) => update({ dates: null, from: next.from, to: next.to, month: null })}
            />
            {truckScoped ? (
              <label className="mhub-field tolls-truck">
                <span>Truck</span>
                <select
                  aria-label="Toll truck"
                  value={truck}
                  onChange={(event) => update({ truck: event.target.value })}
                >
                  <option value="all">All trucks</option>
                  {truckOptions.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="tolls-scope">
                {tab === 'ranking' ? 'Driver totals · all trucks' : 'Published tariff master'}
              </span>
            )}
          </div>
          <div className="mhub-toolbar" ref={setToolbarTarget} aria-label="Toll table controls">
            {tab === 'crossings' && (
              <>
                <label className="mhub-field">
                  <span>Crossings</span>
                  <select
                    aria-label="Crossing status"
                    value={status}
                    onChange={(event) => update({ status: event.target.value })}
                  >
                    <option value="all">All crossings</option>
                    <option value="Estimate">Estimate</option>
                    <option value="Reconciled">Reconciled</option>
                    <option value="Unpriced">Unpriced</option>
                  </select>
                </label>
                <label className="mhub-field">
                  <span>Direction</span>
                  <select
                    aria-label="Crossing direction"
                    value={direction}
                    onChange={(event) => update({ direction: event.target.value })}
                  >
                    <option value="all">Both directions</option>
                    <option value="ONWARD">Onward</option>
                    <option value="RETURN">Return</option>
                    <option value="UNKNOWN">Unknown</option>
                  </select>
                </label>
              </>
            )}
            {(tab === 'report' || tab === 'tolls') && (
              <label className="mhub-field">
                <span>Charges</span>
                <select
                  aria-label="Ledger coverage"
                  value={status === 'Unpriced' ? 'Unpriced' : 'all'}
                  onChange={(event) => update({ status: event.target.value })}
                >
                  <option value="all">{tab === 'tolls' ? 'All tolls' : 'All trucks'}</option>
                  <option value="Unpriced">With unpriced charges</option>
                </select>
              </label>
            )}
            <label className="mhub-field mhub-search-field">
              <span>Search records</span>
              <span className="mhub-search">
                <Search size={15} className="mhub-search-icon" aria-hidden />
                <input
                  type="search"
                  aria-label="Search toll records"
                  value={search}
                  placeholder={
                    tab === 'crossings'
                      ? 'Truck number or toll plaza'
                      : tab === 'plazas' || tab === 'tolls'
                        ? 'Plaza name or state'
                        : tab === 'report'
                          ? 'Truck number'
                          : 'Driver name'
                  }
                  onChange={(event) => update({ search: event.target.value }, { replace: true })}
                />
              </span>
            </label>
          </div>
          <div className="mhub-view">
            {feed.error ? (
              <div className="tolls-error" role="alert">
                <p>{messageOf(feed)}</p>
                <button type="button" className="pshell-btn" onClick={feed.refetch}>
                  Try again
                </button>
              </div>
            ) : (
              <TollsTable
                key={tab}
                tab={tab}
                trackRange={range}
                trackTruck={truck}
                trackPreset={preset}
                onToggle={toggle}
                toolbarTarget={toolbarTarget}
                charts={charts}
                rows={tableRows}
                expandedKeys={expandedKeys}
                loading={feed.loading}
                sortBy={sort.key}
                sortOrder={sort.order}
                onSort={(key, order) => {
                  setSort({ key, order });
                  setPage(1);
                }}
                showing={tableRows.length}
                total={ordered.length}
                paginated
                emptyTitle={
                  tab === 'plazas'
                    ? 'No published toll tariffs in this selection'
                    : 'No toll records in this selection'
                }
                emptyHint="Try another date range, truck or search."
                pagination={
                  <div className="tolls-pagination">
                    <span>
                      Showing {ordered.length ? (visiblePage - 1) * PAGE_SIZE + 1 : 0}–
                      {Math.min(visiblePage * PAGE_SIZE, ordered.length)} of{' '}
                      {ordered.length.toLocaleString('en-IN')} records
                    </span>
                    <div>
                      <button
                        type="button"
                        className="pshell-btn"
                        disabled={visiblePage === 1}
                        onClick={() => {
                          setPage(visiblePage - 1);
                          setExpanded(null);
                        }}
                      >
                        Previous
                      </button>
                      <span>
                        Page {visiblePage} of {pages}
                      </span>
                      <button
                        type="button"
                        className="pshell-btn"
                        disabled={visiblePage >= pages}
                        onClick={() => {
                          setPage(visiblePage + 1);
                          setExpanded(null);
                        }}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                }
              />
            )}
          </div>
          <div className="tolls-footnote">
            {tab === 'plazas'
              ? 'Published single-journey tariffs. A dash means no positive tariff is on file for that class.'
              : tab === 'crossings'
                ? 'Crossing amounts are estimates. Accepted driver bills replace their linked estimates in the ledger.'
                : 'Ledger totals include accepted bills and unreconciled estimates. Unpriced charges remain outside the known amount.'}
            {tab === 'crossings' && status === 'Unpriced' && extraUnknown > 0 && (
              <span>
                {' '}
                Other unpriced ledger charges are included in{' '}
                <button
                  type="button"
                  className="tolls-text-button"
                  onClick={() => changeTab('report')}
                >
                  By truck
                </button>
                .
              </span>
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
