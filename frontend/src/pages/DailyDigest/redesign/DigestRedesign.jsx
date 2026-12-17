import { useEffect, useMemo, useState } from 'react';
import useCopy from '../../../i18n/useCopy';
import FleetDataService from '../../../services/FleetDataService';
import { istDayString } from '../../../utils/dateUtils';
import { attentionGroups, sectionsById } from '../briefingModel';
import { buildOverview } from '../fleetOverviewModel';
import { sectionState } from '../ownerReportModel';
import DIGEST_COPY from './copy';
import { attentionRows, fuelCost, kpiValues, waitingRows } from './digestRedesignModel';
import { keepPicked, truckOptions } from './truckFilterModel';
import { countVehiclesByStatus } from '../../LiveTracking/vehicleStatus';
import DigestTopBar from './DigestTopBar';
import KpiTiles from './KpiTiles';
import FuelCostCard from './FuelCostCard';
import AttentionGrid from './AttentionGrid';
import WaitingCard from './WaitingCard';
import TrucksCard from './TrucksCard';
import DayNumbers from './DayNumbers';
import RunningSection from './RunningSection';
import PlansSection from './PlansSection';
import './digestRedesign.css';
import './digestRedesignParts.css';
import './digestDesign.css';
import './digestDrawer.css';

const NO_GROUPS = { dark: [], stuck: [], stuckCount: 0, neverReported: [], feeds: [] };

function shiftDay(dayStr, deltaDays) {
  const [y, m, d] = String(dayStr || '')
    .split('-')
    .map(Number);
  if (!y || !m || !d) return dayStr;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * The redesigned Daily report. It reads exactly what the current page reads
 * (DailyDigestPage passes the same answers); only the layout and the words
 * change, and the words follow the app language.
 */
export default function DigestRedesign({
  date,
  onDateChange,
  report,
  owner,
  live,
  fleet,
  fuelTrend,
  onRefresh,
  picked = [],
  onPick = () => {},
}) {
  const { t, lang } = useCopy(DIGEST_COPY);
  const [refreshTick, setRefreshTick] = useState(0);
  const [odometerVariance, setOdometerVariance] = useState([]);
  const today = istDayString(new Date());
  const isToday = date === today;

  const digest = report.data?.payload;
  const sections = owner.report$.data?.sections;
  const byId = useMemo(() => sectionsById(sections), [sections]);
  const brief = owner.brief$.data;
  const work = byId.yesterdaysWork?.numbers;
  const overview = useMemo(() => buildOverview(digest, null, work), [digest, work]);
  const groups = useMemo(
    () => (fleet ? attentionGroups({ vehicles: fleet.vehicles, byId }) : NO_GROUPS),
    [fleet, byId],
  );
  // Picked trucks stay in the list even before live positions arrive.
  const trucks = useMemo(
    () => truckOptions([...(fleet?.vehicles || []).map((v) => v.plate), ...picked]),
    [fleet?.vehicles, picked],
  );
  const variancePlates = useMemo(
    () =>
      (picked.length ? picked : (fleet?.vehicles || []).map((v) => v.plate).filter(Boolean)).slice(
        0,
        20,
      ),
    [fleet?.vehicles, picked],
  );

  useEffect(() => {
    if (!date || !variancePlates.length) {
      setOdometerVariance([]);
      return undefined;
    }
    const controller = new AbortController();
    const from = shiftDay(date, -13);

    (async () => {
      const rows = [];
      for (let i = 0; i < variancePlates.length; i += 4) {
        if (controller.signal.aborted) return;
        const batch = variancePlates.slice(i, i + 4);
        const results = await Promise.all(
          batch.map((plate) =>
            FleetDataService.getVehicleUsage(plate, { from, to: date }, controller.signal)
              .then((res) => ({ plate, res }))
              .catch(() => null),
          ),
        );
        for (const item of results) {
          const truth = item?.res?.truth;
          if (
            !truth ||
            !(truth.windows > 0) ||
            truth.odometerKm == null ||
            truth.groundKm == null
          ) {
            continue;
          }
          const variance = truth.unexplainedKm ?? truth.gapKm ?? truth.odometerKm - truth.groundKm;
          const roundedVar = Math.round(variance);
          rows.push({
            id: item.plate,
            name: item.plate,
            headline: `Odo ${Math.round(truth.odometerKm).toLocaleString('en-IN')} km · Ground ${Math.round(truth.groundKm).toLocaleString('en-IN')} km`,
            score: `${roundedVar > 0 ? '+' : ''}${roundedVar.toLocaleString('en-IN')} km`,
            absVar: Math.abs(roundedVar),
            from,
            to: date,
            usage: item.res,
            toUrl: `/vehicles/${encodeURIComponent(item.plate)}?tab=mileage`,
          });
        }
      }
      if (!controller.signal.aborted) {
        rows.sort((a, b) => b.absVar - a.absVar);
        setOdometerVariance(rows);
      }
    })();

    return () => controller.abort();
  }, [date, refreshTick, variancePlates]);
  const untracked = (Array.isArray(sections) ? sections : []).filter(
    (s) => ['moneyIn', 'people'].includes(s.id) && sectionState(s) === 'empty',
  );
  const reportLoading = owner.report$.loading && !owner.report$.data;
  const liveLoading = Boolean(live?.isLoading && !fleet?.vehicles?.length);
  const refreshing = report.loading || owner.report$.loading || owner.brief$.loading;
  const held = digest?.held === true;
  const reportError = report.error && report.error.status !== 404;

  return (
    <div className="dr" data-script={lang === 'hi' || lang === 'bn' ? 'native' : undefined}>
      <div className="dr-page">
        <DigestTopBar
          date={date}
          today={today}
          onDateChange={onDateChange}
          onRefresh={() => {
            setRefreshTick((n) => n + 1);
            onRefresh();
          }}
          refreshing={refreshing}
          generatedAt={owner.report$.data?.generatedAt}
          headline={digest?.headline}
          trucks={trucks}
          picked={picked}
          onPick={onPick}
        />

        {reportError || held ? (
          <p className="dr-notice" role="alert">
            {t('loadFail')}
            <button type="button" className="dr-btn dr-btn--small" onClick={report.refetch}>
              {t('retry')}
            </button>
          </p>
        ) : null}
        {report.error?.status === 404 ? <p className="dr-notice">{t('serverOld')}</p> : null}

        <KpiTiles
          values={{
            ...kpiValues({
              byId,
              brief,
              isToday,
              // With a pick, "moving" and "dark" count the picked trucks only.
              liveCounts: picked.length
                ? countVehiclesByStatus(keepPicked(fleet?.vehicles || [], picked, (v) => v.plate))
                : fleet?.fleetCounts,
            }),
            loadedKm: overview.loadedKm,
            emptyKm: overview.emptyKm,
          }}
          isToday={isToday}
          day={date}
        />

        <div className="dr-grid2 dr-overview-grid">
          <FuelCostCard
            cost={fuelCost(brief)}
            brief$={owner.brief$}
            money={byId.moneyOut?.numbers || null}
            picked={picked}
            day={date}
          />
          <AttentionGrid rows={attentionRows(byId.exceptions)} loading={reportLoading} day={date} />
        </div>
        <div className="dr-grid2 dr-work-grid">
          <WaitingCard
            rows={waitingRows(digest)}
            loading={report.loading && !report.data}
            error={Boolean(reportError || held)}
            onRetry={report.refetch}
          />
          <TrucksCard
            groups={groups}
            health={byId.dataHealth?.numbers || {}}
            vehicles={fleet?.vehicles}
            picked={picked}
            loading={reportLoading || liveLoading}
            liveError={Boolean(live?.error)}
            onRetryLive={live?.refresh}
          />
        </div>

        {untracked.length ? (
          <p className="dr-muted" style={{ marginTop: -8 }}>
            {t('untracked', {
              list: untracked
                .map((s) => (s.id === 'moneyIn' ? t('moneyIn') : t('people')))
                .join(', '),
            })}
          </p>
        ) : null}

        <DayNumbers byId={byId} loading={reportLoading} />

        <RunningSection
          fuelTrend={fuelTrend}
          driversLoading={Boolean(report.loading && !report.data)}
          selectedDay={date}
          odometerVariance={
            odometerVariance.length
              ? odometerVariance
              : Array.isArray(digest?.odometerVariance)
                ? digest.odometerVariance
                : []
          }
          needsWord={(Array.isArray(digest?.needsAttention) ? digest.needsAttention : []).map(
            (s) => ({
              ...s,
              to:
                s.to ||
                (s.subject === 'vehicle'
                  ? `/intelligence?tab=vehicles&vehicle=${encodeURIComponent(s.id)}`
                  : `/intelligence?tab=drivers&driver=${encodeURIComponent(s.id || '')}`),
            }),
          )}
        />

        {/* Waits for the day's report: on a server without it (404) the page
            switches to the release digest, which loads fleet health itself. */}
        {report.data ? (
          <PlansSection day={date} isToday={isToday} picked={picked} refreshTick={refreshTick} />
        ) : null}
      </div>
    </div>
  );
}
