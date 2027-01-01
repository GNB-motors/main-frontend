import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { dailyGaps, dated, groupSum } from '@/components/operationalCharts/chartData';
import { Link } from 'react-router-dom';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import useApi from '../../../hooks/useApi';
import FleetDataService from '../../../services/FleetDataService';
import { formatINR, formatLitres, formatKm, formatNum } from '../../../utils/formatters';
import { formatDateIST, formatDateTimeIST, toISTDateString } from '../../../utils/dateUtils';
import { neverSent, notWorking } from '../../../utils/vehicleSignals';
import { fluidLevels, numeric } from './overview/referenceOverviewModel';
import { litresText, readingAge, validDate } from './fuelReadings';
import TankLevel from './TankLevel';
import { OverviewCardSkeleton } from './overview/OverviewSkeleton';
import './overview/referenceOverview.css';
import './vehicleFuel.css';

export default function FuelPanel({
  registrationNumber,
  recentFuelLogs,
  defBalance,
  health,
  kmPerLitre,
  fleetMaster,
  ialert,
  signals,
  overview: sharedOverview,
  onGoTab,
}) {
  const overview = useApi(
    (signal) => FleetDataService.getVehicleOverview(registrationNumber, signal),
    [registrationNumber],
    {
      enabled: Boolean(registrationNumber) && !sharedOverview,
      scopeKey: registrationNumber,
      dedupeKey: `vehicle-overview:${registrationNumber}`,
    },
  );
  const overviewData = sharedOverview ?? overview.data;
  const [fuel, def] = fluidLevels(overviewData, health, fleetMaster, ialert);
  const hasFuelSensor = !neverSent(signals, 'fuel');
  const hasDefSensor = !neverSent(signals, 'def');
  const fuelBroken = notWorking(signals, 'fuel');
  const hasLevel = hasFuelSensor && !fuelBroken && (fuel.litres != null || fuel.percent != null);
  // Every fill of this truck in Diesel & Mileage (there is no /fuel-ledger page).
  const refuelsLink = `/mileage?${new URLSearchParams({
    tab: 'live',
    subtab: 'stream',
    search: registrationNumber || '',
  })}`;
  const fuelCapacity =
    numeric(overviewData?.fuel?.capacityL) ??
    numeric(health?.primaryFuelTankCapacityL) ??
    numeric(fleetMaster?.fuelTankCapacity) ??
    numeric(fleetMaster?.fuelCapacity) ??
    numeric(ialert?.primaryFuelTankCapacityL);
  const defCapacity =
    numeric(overviewData?.def?.capacityL) ??
    numeric(health?.defTankCapacityL) ??
    numeric(fleetMaster?.defCapacity) ??
    numeric(ialert?.defTankCapacityL);
  const economy = numeric(kmPerLitre?.kmPerL) ?? numeric(kmPerLitre?.ecuKmPerL);
  const range = hasLevel && fuel.litres != null && economy > 0 ? fuel.litres * economy : null;
  const fuelToday = numeric(health?.today?.fuelBurnedL);
  const todayAt = health?.today?.at ?? health?.canAt ?? health?.pulledAt;
  const todayKnown = validDate(todayAt) && toISTDateString(todayAt) === toISTDateString(new Date());
  const logs = Array.isArray(recentFuelLogs) ? recentFuelLogs : [];
  const claimed = numeric(defBalance?.claimedAdblueL);
  const measured = numeric(defBalance?.telemetryDefL);
  const balance = numeric(defBalance?.expectedBalanceL);
  const auditable = claimed != null && measured != null && balance != null;
  const flags = numeric(defBalance?.flagCount);
  const auditRows = [
    ['DEF bought', claimed, 'Claimed AdBlue from the balance ledger'],
    ['DEF used · telemetry', measured, 'Telemetry-measured DEF consumption'],
    ['Expected balance', balance, 'Expected balance reported by the ledger'],
  ];
  return (
    <PanelErrorBoundary name="vehicle-fuel">
      <div className="vdo-overview vfuel">
        {overview.loading && !overviewData ? (
          <OverviewCardSkeleton />
        ) : (
          <section className="vdo-card vfuel-summary">
            <div className="vfuel-between">
              <h3>Fuel &amp; DEF levels</h3>
              <span className="vfuel-badge">
                {!hasFuelSensor && !hasDefSensor
                  ? 'No fuel sensor'
                  : hasLevel
                    ? readingAge(fuel.at) >= 1
                      ? 'Historical sensor reading'
                      : 'Latest available sensor reading'
                    : 'Sensor reading unavailable'}
              </span>
            </div>
            <div className="vfuel-tanks">
              {hasFuelSensor ? (
                <TankLevel
                  label="Diesel"
                  reading={fuel}
                  capacity={fuelCapacity}
                  broken={fuelBroken}
                />
              ) : (
                <p className="vdo-missing">
                  No fuel sensor data from this GPS box. Fuel bills are listed below.
                </p>
              )}
              {hasDefSensor ? (
                <TankLevel
                  label="DEF (AdBlue)"
                  reading={def}
                  capacity={defCapacity}
                  broken={notWorking(signals, 'def')}
                />
              ) : null}
            </div>
            <div className="vfuel-stats">
              {hasFuelSensor ? (
                <>
                  <div>
                    <span>Range at fuel reading</span>
                    <strong>{range != null ? formatKm(range) : 'No estimate'}</strong>
                    <small>
                      {range != null
                        ? `${formatLitres(fuel.litres)} × ${formatNum(economy)} km/L reported economy`
                        : 'Requires fuel litres and measured economy'}
                    </small>
                  </div>
                  <div>
                    <span>Burned today</span>
                    <strong>{todayKnown ? litresText(fuelToday) : 'No current reading'}</strong>
                    <small>
                      {todayKnown && fuelToday != null
                        ? 'Daily consumption reported by telemetry'
                        : 'A current daily consumption reading is unavailable'}
                    </small>
                  </div>
                </>
              ) : null}
              {hasFuelSensor || economy > 0 ? (
                <div>
                  <span>Fuel economy</span>
                  <strong>{economy > 0 ? `${formatNum(economy)} km/L` : 'Not measured'}</strong>
                  <small>Reported vehicle economy; no assumed mileage</small>
                </div>
              ) : null}
            </div>
          </section>
        )}
        <div className="vfuel-middle">
          <section className="vdo-card vfuel-insight">
            <span className="vfuel-eyebrow">✧ Fuel record coverage</span>
            <p className="vfuel-insight-lead">
              {logs.length
                ? `${logs.length} recent fuel ${logs.length === 1 ? 'entry is' : 'entries are'} available for this vehicle.`
                : 'No recent fuel entries were returned for this vehicle.'}
            </p>
            <p>
              {!hasFuelSensor
                ? 'Bills are the only fuel record of this truck, so they cannot be checked against the tank.'
                : hasLevel && fuel.litres != null
                  ? 'The tank level is a sensor snapshot. Check its timestamp before using it to plan a refuel.'
                  : 'A tank reading is not available in litres. The remaining range cannot be estimated without a measured fuel level and economy.'}
            </p>
            <div className="vfuel-comparison">
              {hasLevel ? (
                <div>
                  <small>Fuel in tank</small>
                  <strong>{litresText(fuel.litres)}</strong>
                  <small>Latest available reading</small>
                </div>
              ) : null}
              <div>
                <small>Refuel records</small>
                <strong>{formatNum(logs.length)}</strong>
                <small>Recent entries returned</small>
              </div>
            </div>
            <p>
              Missing entries alone do not establish fuel loss or unlogged refuels. Reconciliation
              needs matching distance, consumption and purchase records for the same period.
            </p>
          </section>
          <section className="vdo-card vfuel-refuels">
            <div className="vfuel-between">
              <h3>Refuels</h3>
              <Link to={refuelsLink}>All fuel entries →</Link>
            </div>
            {!logs.length ? (
              <div className="vfuel-empty">
                <span className="vfuel-empty-icon" aria-hidden="true">
                  ⛽
                </span>
                <h3>No recent refuels on record</h3>
                <p>Fuel receipts submitted by drivers or entered in the fuel ledger appear here.</p>
                <Link className="vfuel-button" to={refuelsLink}>
                  Open fuel ledger →
                </Link>
              </div>
            ) : (
              <OperationalView
                charts={() => [
                  {
                    type: 'area',
                    title: 'Daily spend on recent fuel entries',
                    unit: '₹',
                    note: 'Based on the recent diesel and AdBlue entries shown for this truck.',
                    points: dailyGaps(
                      dated(
                        groupSum(
                          logs,
                          (log) => toISTDateString(log.refuelTime),
                          (log) => log.totalAmount,
                        ),
                        (row) => row.label,
                        (row) => row.value,
                      ),
                    ),
                  },
                ]}
              >
                <div className="vfuel-table-wrap">
                  <table className="vfuel-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Fuel / location</th>
                        <th>Litres</th>
                        <th>Rate</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log, index) => (
                        <tr key={log.id || index}>
                          <td>{validDate(log.refuelTime) ? formatDateIST(log.refuelTime) : '—'}</td>
                          <td>
                            {log.fuelType || 'Not specified'}
                            <small>{log.location || 'Location not recorded'}</small>
                          </td>
                          <td>
                            {numeric(log.litres) != null ? formatLitres(Number(log.litres)) : '—'}
                          </td>
                          <td>
                            {numeric(log.rate) != null
                              ? formatINR(Number(log.rate), { decimals: 2 })
                              : '—'}
                          </td>
                          <td>
                            {numeric(log.totalAmount) != null
                              ? formatINR(Number(log.totalAmount))
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </OperationalView>
            )}
          </section>
        </div>
        {hasDefSensor ? (
          <section className="vdo-card vfuel-audit">
            <div className="vfuel-between">
              <div>
                <h3>DEF balance check</h3>
                <p>Compares recorded AdBlue purchases and telemetry consumption.</p>
              </div>
              <span className="vfuel-badge">
                {auditable
                  ? flags != null && flags > 0
                    ? `${flags} audit flags`
                    : 'Ledger data available'
                  : 'Can’t audit yet'}
              </span>
            </div>
            <div className="vfuel-audit-grid">
              {auditRows.map(([label, value, note]) => (
                <div key={label}>
                  <span>
                    {label}
                    <small>{value == null ? 'Missing' : 'Reported'}</small>
                  </span>
                  <strong>{litresText(value)}</strong>
                  <p>{value == null ? 'No value returned by the DEF balance ledger.' : note}</p>
                </div>
              ))}
            </div>
            <div className="vfuel-audit-note">
              <span>
                {auditable
                  ? `Ledger computed ${validDate(defBalance?.lastComputedAt) ? formatDateTimeIST(defBalance.lastComputedAt) : 'at an unavailable timestamp'}. ${flags == null ? 'Audit flag count unavailable.' : `${flags} flags reported; this alone does not confirm SCR health.`}`
                  : 'A complete balance check requires purchases, measured consumption and an expected balance. Missing data does not mean the check passed.'}
              </span>
              {onGoTab ? (
                <button onClick={() => onGoTab('telemetry')}>Open telemetry →</button>
              ) : null}
            </div>
          </section>
        ) : null}
        {numeric(health?.lifetimeFuelConsumedL) != null ||
        numeric(health?.lifetimeDefConsumedL) != null ? (
          <section className="vdo-card">
            <h3>Lifetime counters</h3>
            <div className="vfuel-stats">
              <div>
                <span>Diesel consumed</span>
                <strong>{litresText(health?.lifetimeFuelConsumedL)}</strong>
              </div>
              <div>
                <span>DEF consumed</span>
                <strong>{litresText(health?.lifetimeDefConsumedL)}</strong>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </PanelErrorBoundary>
  );
}
