import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { canEditSap } from '../Sap/sapModel';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { tripOpsOn } from '../TripOps/shared/tripOpsAccess';
import { getUserRole } from '../../utils/session';
import EnterprisePagination from '../../components/ui/EnterprisePagination';
import { useKnownEtas } from '../../hooks/useKnownEtas';
import TripPlansTable from './TripPlansTable';
import ManualTripDialog from './ManualTripDialog';
import TripPlanDialog from './TripPlanDialog';
import TripRangePicker from './TripRangePicker';
import { tripApprovalsHref, tripReportHref } from './tripWorkspace';
import tripColumns, { hiddenColumnsNote } from './tripColumns';
import TripHistoryTab from './TripHistoryTab';
import PlaceQuestionsTab from './PlaceQuestionsTab';
import TripKpiStrip from './TripKpiStrip';
import NeedsAnswerBanner from './NeedsAnswerBanner';
import AutoTripCoverage from './AutoTripCoverage';
import AddTripMenu from './AddTripMenu';
import FilterChip from './FilterChip';
import TripListTools from './TripListTools';
import TripsTable from './TripsTable';
import TripViewSwitch from './TripViewSwitch';
import useTripDialog from './useTripDialog';
import useTripReads, { PAGE_SIZE } from './useTripReads';
import useTripSearch from './useTripSearch';
import useTripSort from './useTripSort';
import useTripVehicle from './useTripVehicle';
import { typicalMileage, typicalRun } from './tripListModel';
import { readRange, writeRange } from './tripRange';
import {
  legParams,
  readTripFilters,
  readTripView,
  VIEW,
  viewParams,
  withParams,
} from './tripViews';
import './AutoTrips.css';
import './TripsWorkspace.css';
import './TripsRedesign.css';
import './TripList.css';
import './TripViews.css';

/**
 * Trips: four views of the same fleet (the list, the places to review, the stop
 * history and the planned trips). The URL holds the view, the period, the truck
 * and every filter, so a link and the Back button bring the same page back.
 */
export default function AutoTripsPage() {
  const [params, setParams] = useSearchParams();
  const view = readTripView(params);
  const filters = readTripFilters(params);
  const range = readRange(params);
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const planned = view === VIEW.PLANNED;
  const [toolbarTarget, setToolbarTarget] = useState(null);

  const [dialog, setDialog] = useTripDialog(params, setParams);
  const search = useTripSearch(params, setParams);
  const vehicle = useTripVehicle(params, setParams, search.setInput);
  const sorting = useTripSort(params, setParams);
  const reads = useTripReads({
    range,
    vehicleId: vehicle.id,
    filters,
    search: params.get('search') || '',
    sort: sorting.sort,
    page,
    planned,
  });
  const { list, plans, delivered, waiting, questions, counts } = reads;

  const show = (next) => setParams(viewParams(params, next));
  // A tile or a status answers with the trips themselves, whatever view was open.
  const showStatus = (status) =>
    setParams(withParams(viewParams(params, VIEW.TRIPS), { status, leg: '' }));
  const filterBy = (changes) => setParams(withParams(params, changes), { replace: true });

  const run = useMemo(() => typicalRun(delivered.data?.items), [delivered.data]);
  const mileage = useMemo(() => typicalMileage(delivered.data?.items), [delivered.data]);

  const role = getUserRole();
  const { isEnabled } = useFeatureFlags();
  // SAP is contract data: owners and managers of an org with SAP only.
  const showSap = canEditSap(role) && isEnabled('sapV2');
  // Destinations we know, with the arrival band (refreshed every 5 min).
  const knownEtas = useKnownEtas();
  // Load columns (Trip Operations): tonnes, freight and papers with tripLoads;
  // margin also needs the costs side.
  const showLoads = tripOpsOn('tripLoads');
  const { columns, hidden } = tripColumns({
    showSap,
    showLoads,
    showMargin: showLoads && tripOpsOn('tripCosts'),
    refetch: list.refetch,
    searchParams: params,
    knownEtas,
    rows: list.data?.items ?? [],
  });

  const total = (planned ? plans.data?.total : list.data?.total) ?? 0;
  const pagination = (
    <EnterprisePagination
      page={page}
      totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
      totalItems={total || null}
      pageSize={PAGE_SIZE}
      onPageChange={(next) => {
        const updated = withParams(params, {});
        if (next > 1) updated.set('page', next);
        setParams(updated);
      }}
    />
  );
  const here = `/auto-trips${params.size ? `?${params}` : ''}`;
  const showBanner =
    view === VIEW.TRIPS && ['', 'NEEDS_REVIEW'].includes(filters.status) && counts.review > 0;

  return (
    <div className={`atx-page atx-list${view === VIEW.PLACES ? ' atx-list--places' : ''}`}>
      <div className="atx-wrap">
        <header className="atx-head">
          <div className="atx-head-main">
            <div className="atx-title-row">
              <h1 className="atx-title">Trips</h1>
              <AutoTripCoverage />
            </div>
            <p className="atx-sub">
              Every run from plant to drop, found from the trucks&apos; GPS. Open a trip to replay
              it.
            </p>
          </div>
          <div className="atx-actions">
            <AddTripMenu onChoose={setDialog} />
          </div>
        </header>

        {view !== VIEW.PLACES ? (
          <TripKpiStrip
            counts={counts}
            todayCount={reads.todayCount}
            rangeIsToday={range.range === 'today'}
            selectedTab={view === VIEW.TRIPS && !filters.leg ? filters.status : null}
            onSelect={showStatus}
            run={run}
            mileage={mileage}
            runLoading={delivered.loading}
            runFailed={Boolean(delivered.error)}
          />
        ) : null}

        <section className="atx-trip-workspace" aria-label="Trip workspace">
          <div className="atx-workspace-nav">
            <TripViewSwitch
              view={view}
              places={questions.data?.total ?? null}
              planned={reads.plannedCount}
              onChange={show}
            />
          </div>
          <div
            className="atx-workspace-toolbar"
            ref={setToolbarTarget}
            aria-label="Trip view controls"
          >
            <TripRangePicker
              value={range}
              onChange={(next) =>
                setParams(withParams(writeRange(params, next), {}), { replace: true })
              }
            />
          </div>

          {showBanner ? (
            <NeedsAnswerBanner
              total={counts.review}
              questions={questions.data?.items}
              questionsTotal={questions.data?.total}
              questionsTrips={questions.data?.tripsAffected}
              questionsLoading={questions.loading}
              questionsFailed={Boolean(questions.error)}
              onAnswerPlaces={() => show(VIEW.PLACES)}
            />
          ) : null}

          {vehicle.id && view !== VIEW.HISTORY ? (
            <FilterChip
              action="Show all trucks"
              onClear={() => filterBy({ vehicleId: '', vehicle: '' })}
            >
              Truck: {vehicle.plate || 'Selected truck'}
            </FilterChip>
          ) : null}
          {filters.dropSiteId && view === VIEW.TRIPS ? (
            <FilterChip
              action="Show all drops"
              onClear={() => filterBy({ dropSiteId: '', dropName: '' })}
            >
              Drop: {params.get('dropName') || 'Selected place'}
            </FilterChip>
          ) : null}

          {view === VIEW.HISTORY ? (
            <section className="atx-panel" aria-label="Stop history">
              <TripHistoryTab
                vehicle={vehicle}
                params={params}
                setParams={setParams}
                toolbarTarget={toolbarTarget}
              />
            </section>
          ) : null}
          {view === VIEW.PLACES ? (
            <section className="atx-panel" aria-label="Places to review">
              <div className="atx-panel-body">
                <PlaceQuestionsTab
                  key={reads.periodKey}
                  query={questions}
                  canAnswer={['OWNER', 'MANAGER'].includes(role)}
                  onAnswered={() => [waiting, delivered, list].forEach((read) => read.refetch())}
                />
              </div>
            </section>
          ) : null}
          {planned ? (
            <section className="atx-panel" aria-label="Planned trips">
              <TripPlansTable
                data={plans.data}
                loading={plans.loading}
                error={plans.error}
                refetch={plans.refetch}
                pagination={pagination}
                toolbarTarget={toolbarTarget}
              />
            </section>
          ) : null}
          {view === VIEW.TRIPS ? (
            <TripsTable
              list={{ ...list, retry: reads.retry }}
              columns={columns}
              params={params}
              sorting={sorting}
              pagination={pagination}
              toolbarTarget={toolbarTarget}
              empty={{
                search: params.get('search') || '',
                allTime: range.range === 'all',
                filtered: Boolean(filters.status || filters.leg || filters.sapVerdict),
              }}
              tools={
                <TripListTools
                  note={list.loading ? null : hiddenColumnsNote(hidden, filters.status)}
                  filters={filters}
                  counts={counts}
                  showSap={showSap}
                  search={search.input}
                  onSearch={search.setInput}
                  onStatus={(status) => setParams(withParams(params, { status }))}
                  onLeg={(leg) => setParams(legParams(params, leg))}
                  onSap={(sapVerdict) => filterBy({ sapVerdict })}
                  reportHref={
                    isEnabled('reports') ? tripReportHref({ range, vehicle, returnTo: here }) : null
                  }
                  approvalsHref={tripApprovalsHref(here)}
                />
              }
            />
          ) : null}
        </section>
      </div>

      <ManualTripDialog
        open={dialog === 'manual'}
        onOpenChange={(open) => setDialog(open ? 'manual' : null)}
        onAdded={list.refetch}
      />
      <TripPlanDialog
        open={dialog === 'plan'}
        onOpenChange={(open) => setDialog(open ? 'plan' : null)}
        onCreated={() => {
          setParams(withParams(viewParams(params, VIEW.PLANNED), { new: '' }));
          plans.refetch();
        }}
      />
    </div>
  );
}
