import { useApi } from '../../../hooks/useApi';
import { formatInrCompact, formatNum } from '../../../utils/formatters';
import { MileageApi } from '../mileageApi';
import { kpisFromSources } from '../cycleRows';
import InfoTip from './InfoTip';

const Tile = ({ label, explanation, value, critical, onOpen, children }) => (
  <section className="mhub-kpi" aria-label={label}>
    <div className="mhub-kpi-head">
      {onOpen ? (
        <button className="mhub-kpi-link" type="button" onClick={onOpen}>
          {label}
        </button>
      ) : (
        <span>{label}</span>
      )}
      {explanation && <InfoTip explanation={explanation} />}
    </div>
    <div className={critical ? 'mhub-kpi-value mhub-kpi-value--critical' : 'mhub-kpi-value'}>
      {value}
    </div>
    <div className="mhub-kpi-foot">{children}</div>
  </section>
);

export default function MileageKpiBar({
  range,
  showFleetKmL = false,
  onOpenPerformance,
  onOpenSpend,
  onOpenCoverage,
  onOpenCheck,
  refreshKey = 0,
}) {
  const scope = JSON.stringify([range.manufacturers || range.manufacturer, range.from, range.to]);
  const feed = useApi(
    (signal) =>
      MileageApi.unifiedFeed(range, { fuelType: 'DIESEL', summaryOnly: true, limit: 1 }, signal),
    [range.manufacturers || range.manufacturer, range.from, range.to, refreshKey],
    { scopeKey: scope },
  );
  const models = useApi(
    (signal) => MileageApi.modelComparison(range, signal),
    [range.manufacturers || range.manufacturer, range.from, range.to, refreshKey],
    { enabled: showFleetKmL, scopeKey: scope },
  );

  const k = kpisFromSources({
    feedMeta: feed.data?.meta || null,
    modelData: showFleetKmL ? models.data?.data || null : null,
  });
  const pending = feed.loading ? '…' : '—';
  const noBills = k.bills === 0;
  const missed = k.sensorFills == null ? null : k.sensorFills - k.matched;
  const skipped = models.data?.meta?.excludedCycleCount;
  const fleetNote = !showFleetKmL
    ? 'Mileage access required'
    : models.error
      ? 'Could not load mileage'
      : k.vehicleCount > 0
        ? `${formatNum(k.vehicleCount)} trucks with completed cycles`
        : models.loading
          ? 'Loading completed cycles…'
          : 'No full-tank cycles in these dates';

  return (
    <div className="mhub-kpis">
      <Tile
        label="Fill-to-fill mileage"
        onOpen={showFleetKmL ? onOpenPerformance : null}
        value={
          k.fleetKmPerL != null ? (
            <>
              {k.fleetKmPerL.toFixed(2)}
              <small>km/L</small>
            </>
          ) : showFleetKmL && models.loading ? (
            '…'
          ) : (
            '—'
          )
        }
        explanation={
          showFleetKmL
            ? {
                title: 'Fill-to-fill mileage',
                text: 'Total distance divided by total diesel across eligible full-tank cycles that ended in the selected dates. Includes loaded and empty running.',
                lines: [
                  ['Trucks', k.vehicleCount != null ? formatNum(k.vehicleCount) : '—'],
                  ['Cycles skipped', skipped != null ? formatNum(skipped) : '—'],
                ],
              }
            : null
        }
      >
        {fleetNote}
      </Tile>

      <Tile
        label="Diesel spend"
        onOpen={onOpenSpend}
        value={noBills ? '—' : k.spendInr != null ? formatInrCompact(k.spendInr) : pending}
        explanation={{
          title: 'Diesel spend',
          text: 'Total billed for diesel in the selected dates.',
          lines: [],
        }}
      >
        {noBills
          ? 'No bills uploaded in these dates'
          : k.bills != null
            ? `${formatNum(k.bills)} diesel bills`
            : feed.error
              ? 'Could not load bills'
              : null}
      </Tile>

      <Tile
        label="Sensor fills matched"
        onOpen={onOpenCoverage}
        value={
          k.sensorFills != null && k.sensorFills > 0 ? (
            <>
              {formatNum(k.matched)}
              <small>of {formatNum(k.sensorFills)}</small>
            </>
          ) : (
            pending
          )
        }
        explanation={{
          title: 'Sensor fills matched',
          text: 'Sensor-detected fills paired with a diesel bill. The matched count includes bills whose litres disagree with the tank reading.',
          lines: [],
        }}
      >
        {k.sensorFills === 0
          ? 'No sensor fills in these dates'
          : missed != null
            ? `${formatNum(missed)} without a confirmed match`
            : feed.error
              ? 'Could not load matches'
              : null}
      </Tile>

      <Tile
        label="Bills to check"
        onOpen={onOpenCheck}
        value={k.matched > 0 ? formatNum(k.flagged) : pending}
        critical={k.flagged > 0}
        explanation={{
          title: 'Bills to check',
          text: 'Matched diesel bills whose billed litres and tank rise differ by more than the truck’s usual variation.',
          lines: [],
        }}
      >
        {k.matched > 0
          ? k.flagged > 0
            ? 'Bill and tank readings disagree'
            : 'No flagged diesel bills'
          : feed.error
            ? 'Could not load checks'
            : k.matched === 0
              ? 'No matched bills to check yet'
              : null}
      </Tile>
    </div>
  );
}
