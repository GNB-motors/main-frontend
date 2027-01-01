import { OverviewCardSkeleton } from './OverviewSkeleton';
import DataTooltip from '../../../../components/ui/DataTooltip';
import useOpenDriverEditor from './useOpenDriverEditor';
import { Link } from 'react-router-dom';
import { formatKm, formatNum } from '../../../../utils/formatters';
import { formatDateIST } from '../../../../utils/dateUtils';
import { neverSent, notWorking } from '../../../../utils/vehicleSignals';
import { daysSince } from '../../vehicle360Logic';
import { initials } from './initials';
import {
  documentRows,
  fluidLevels,
  numeric,
  serviceProgress,
  shortDate,
} from './referenceOverviewModel';

function CardHead({ title, children }) {
  return (
    <div className="vdo-card-head">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function DistanceCard({ series, prediction, overview, loading, signals }) {
  const measured = series.filter((day) => day.km != null);
  const total = measured.reduce((sum, day) => sum + day.km, 0);
  const max = Math.max(1, ...measured.map((day) => day.km));
  const pace = numeric(prediction?.avgKmPerDay);
  const target = numeric(overview?.monthlyTargetKm);
  const lastEngineIndex = series.findLastIndex((day) => day.engineKm != null);
  const hasGpsAfter =
    lastEngineIndex >= 0 && series.slice(lastEngineIndex + 1).some((day) => day.gpsOnly);
  if (loading && !measured.length) return <OverviewCardSkeleton className="vdo-distance" chart />;
  if (!measured.length) {
    // Thirty empty bars look like thirty days parked. One line says what is true.
    return (
      <section className="vdo-card vdo-distance">
        <h3>Last 30 days</h3>
        <p className="vdo-missing">
          {neverSent(signals, 'odometer')
            ? 'Daily distance is not measured: this GPS box sends no odometer.'
            : 'No distance was measured in the last 30 days.'}
        </p>
      </section>
    );
  }
  return (
    <section className="vdo-card vdo-distance">
      <div className="vdo-distance-head">
        <div className="vdo-distance-heading">
          <h3>Last 30 days</h3>
          <p>
            {[
              formatKm(total),
              pace != null ? `${formatNum(pace)} km/day pace` : null,
              target > 0
                ? `${Math.round((total / target) * 100)}% of the ${formatNum(target)} km target`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="vdo-distance-legend">
          <span>
            <i className="vdo-bar-key" />
            Engine-confirmed km
          </span>
          <span>
            <i className="vdo-bar-key vdo-bar-key--gps" />
            GPS-only km
          </span>
        </div>
      </div>
      <div
        className="vdo-bars"
        role="group"
        aria-label="Recorded daily distance for the last 30 days; solid bars are engine-confirmed and dashed bars are GPS-only"
      >
        {series.map((day, index) => (
          <button
            key={day.day}
            type="button"
            className="vdo-bar-hit"
            aria-label={`${shortDate(`${day.day}T12:00:00+05:30`)} · ${day.km == null ? 'Not measured' : `${formatKm(day.km)} · ${day.gpsOnly ? 'GPS-estimated' : 'Engine-confirmed'}`}`}
          >
            <span
              className={`vdo-bar${day.gpsOnly ? ' vdo-bar--gps' : ''}${day.km == null || day.km === 0 ? ' vdo-bar--empty' : ''}`}
              style={{ height: day.km > 0 ? `${Math.max(4, (day.km / max) * 100)}%` : '2px' }}
            />
            <DataTooltip
              className={`vdo-distance-tooltip${index > series.length / 2 ? ' vdo-distance-tooltip--end' : ''}`}
              aria-hidden="true"
              label="Daily distance"
              value={day.km == null ? 'Not measured' : formatKm(day.km)}
              details={[
                shortDate(`${day.day}T12:00:00+05:30`),
                day.km == null
                  ? 'No distance reading available'
                  : day.gpsOnly
                    ? 'GPS-estimated'
                    : 'Engine-confirmed',
              ]}
            />
          </button>
        ))}
        {hasGpsAfter ? (
          <div
            className={`vdo-engine-cutoff${lastEngineIndex > 20 ? ' vdo-engine-cutoff--end' : ''}`}
            style={{ left: `${((lastEngineIndex + 1) / 30) * 100}%` }}
          >
            <span>
              Engine data stopped · {shortDate(`${series[lastEngineIndex].day}T12:00:00+05:30`)}
            </span>
          </div>
        ) : null}
      </div>
      <div className="vdo-chart-dates">
        {[0, 7, 14, 21, 29].map((i) => (
          <span key={i}>{i === 29 ? 'Today' : shortDate(`${series[i].day}T12:00:00+05:30`)}</span>
        ))}
      </div>
    </section>
  );
}

export function ServiceCard({ prediction, health, signals, onGoTab }) {
  const service = serviceProgress(prediction, health);
  const hasForecast = service.remaining != null || Boolean(prediction?.projectedServiceDueDate);
  if (neverSent(signals, 'service') && !hasForecast) {
    return (
      <section className="vdo-card">
        <CardHead title="Next service" />
        <p className="vdo-missing">
          No service readings from this GPS box. Add a service record to track this.
        </p>
        <Link className="vdo-button" to="/vehicles/service-intelligence/add-service">
          Add service record
        </Link>
      </section>
    );
  }
  const overdue = service.remaining != null && service.remaining < 0;
  return (
    <section className="vdo-card">
      <CardHead title="Next service">
        <button type="button" className="vdo-link" onClick={() => onGoTab('service')}>
          Details →
        </button>
      </CardHead>
      <div className="vdo-service-figure">
        <strong className={overdue ? 'vdo-danger' : undefined}>
          {service.remaining == null ? '—' : formatKm(Math.abs(service.remaining))}
        </strong>
        <span>{overdue ? 'overdue' : 'to go'}</span>
      </div>
      <div className="vdo-service-progress">
        <div className="vdo-level-track">
          <span
            style={{
              width: `${service.percent ?? 0}%`,
              ...(overdue ? { background: '#DD3030' } : {}),
            }}
          />
        </div>
        <div className="vdo-service-scale">
          <span>{formatNum(service.last)}</span>
          <span>{formatNum(service.current)} at forecast</span>
          <span>{formatNum(service.next)}</span>
        </div>
      </div>
      <div className="vdo-service-note">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.2"
            fill="#FFFFFF"
            stroke="#6A43D8"
            strokeWidth="1.6"
            strokeDasharray="0.1 2.7"
            strokeLinecap="round"
          />
        </svg>
        <span>
          {prediction?.projectedServiceDueDate ? (
            <>
              Predicted due <b>{formatDateIST(prediction.projectedServiceDueDate)}</b>
              {prediction.avgKmPerDay != null
                ? ` at the ${formatNum(prediction.avgKmPerDay)} km/day pace`
                : ''}
              .
              {service.age >= 1
                ? ` The odometer is ${service.age} day${service.age === 1 ? '' : 's'} old, so the real figure may be closer.`
                : ''}
            </>
          ) : (
            'A service date will appear when a forecast is available.'
          )}
        </span>
      </div>
    </section>
  );
}

export function DriverCard({ driver }) {
  const dutyDays = daysSince(driver?.assignmentStartDate);
  const { openDriver, opening } = useOpenDriverEditor();
  return (
    <section className="vdo-card">
      <CardHead title="Assigned driver">
        {driver ? (
          // The driver's own page: their details, and the truck they drive.
          <button
            type="button"
            className="vdo-link"
            disabled={opening}
            onClick={() => openDriver(driver)}
          >
            {opening ? 'Opening…' : 'Change →'}
          </button>
        ) : (
          <Link className="vdo-link" to="/drivers">
            Assign →
          </Link>
        )}
      </CardHead>
      <div className="vdo-driver">
        <span className="vdo-driver-avatar" aria-hidden="true">
          {initials(driver?.name) || '—'}
        </span>
        <div className="vdo-driver-info">
          <strong>{driver?.name || 'No driver assigned yet'}</strong>
          <span>
            {[
              dutyDays != null
                ? dutyDays === 0
                  ? 'On duty today'
                  : `On duty for ${dutyDays} day${dutyDays === 1 ? '' : 's'}`
                : null,
              driver?.mobileNumber,
            ]
              .filter(Boolean)
              .join(' · ') || 'Assign a driver to this vehicle'}
          </span>
        </div>
      </div>
      <div className="vdo-info-rows">
        <div>
          <span>Driving licence</span>
          <span>{driver?.licenseNumber ? 'On file' : 'Not on record'}</span>
        </div>
        <div>
          <span>Shift</span>
          <span>{driver ? 'Active' : 'Not assigned'}</span>
        </div>
      </div>
      {driver?.mobileNumber ? (
        <a className="vdo-button" href={`tel:${driver.mobileNumber}`}>
          Call driver
        </a>
      ) : (
        <Link className="vdo-button" to="/drivers">
          {driver ? 'Driver details' : 'Assign driver'}
        </Link>
      )}
    </section>
  );
}

export function DocumentsCard({ documents, onGoTab }) {
  const rows = documentRows(documents);
  const recorded = rows.filter((row) => row.present).length;
  const problem = recorded < rows.length || rows.some((row) => row.expired);
  return (
    <section className="vdo-card">
      <CardHead title="Documents">
        <span className={`vdo-doc-count${problem ? ' vdo-danger' : ''}`}>
          {recorded} of {rows.length} on record
        </span>
      </CardHead>
      <div className="vdo-info-rows vdo-documents">
        {rows.map((row) => (
          <div key={row.type}>
            <span>
              <i
                className={`vdo-doc-box${row.present ? ' vdo-doc-box--present' : ''}`}
                aria-hidden="true"
              >
                {row.present ? '✓' : ''}
              </i>
              {row.label}
            </span>
            <span className={row.expired ? 'vdo-danger' : row.present ? '' : 'vdo-muted'}>
              {row.status}
            </span>
          </div>
        ))}
      </div>
      <p className="vdo-note">
        {recorded < rows.length
          ? 'Expiry can’t be checked until these are uploaded.'
          : 'Keep these documents current for uninterrupted operations.'}
      </p>
      <button
        className="vdo-button vdo-button--primary"
        type="button"
        onClick={() => onGoTab('documents')}
      >
        Upload documents
      </button>
    </section>
  );
}

const readingSource = (fluid) => {
  if (fluid.broken) return 'stays the same while driving';
  return fluid.at ? `from ${shortDate(fluid.at)}` : 'not reported';
};

export function FuelCard({ overview, health, fleetMaster, ialert, signals, onGoTab }) {
  // A tank the box never reported has no row; a stuck sensor has one that says so.
  const fluids = fluidLevels(overview, health, fleetMaster, ialert)
    .filter((fluid) => !neverSent(signals, fluid.signal))
    .map((fluid) =>
      notWorking(signals, fluid.signal)
        ? { ...fluid, broken: true, percent: null, litres: null, at: null }
        : fluid,
    );
  const dates = fluids.map((fluid) => fluid.at).filter(Boolean);
  const sameDate = dates.length === 2 && shortDate(dates[0]) === shortDate(dates[1]);
  const stale = fluids.some((fluid) => daysSince(fluid.at) >= 1);
  const bills = overview?.fuelBills30 ?? null;
  return (
    <section className="vdo-card">
      <CardHead title="Fuel">
        <button type="button" className="vdo-link" onClick={() => onGoTab('fuel')}>
          History →
        </button>
      </CardHead>
      <div className="vdo-fluids">
        {fluids.map((fluid) => (
          <div className="vdo-fluid" key={fluid.label}>
            <div className="vdo-fluid-label">
              <span>{fluid.label}</span>
              <strong>
                {fluid.broken
                  ? 'Not working'
                  : `${fluid.percent != null ? `${formatNum(fluid.percent)}%` : '—'} · ${
                      fluid.litres != null ? `${formatNum(fluid.litres)} L` : '— L'
                    }`}
              </strong>
            </div>
            <div className="vdo-level-track vdo-fluid-track">
              <span
                style={{
                  width: `${Math.max(0, Math.min(100, fluid.percent ?? 0))}%`,
                  background: stale ? '#C56200' : '#4469F0',
                  opacity: stale ? 0.55 : 1,
                }}
              />
            </div>
          </div>
        ))}
        {fluids.length ? (
          <span className={`vdo-reading-date${stale ? ' vdo-reading-date--stale' : ''}`}>
            {sameDate
              ? `Both readings from ${shortDate(dates[0])}`
              : fluids
                  .map((fluid) => `${fluid.label.split(' · ')[0]} ${readingSource(fluid)}`)
                  .join(' · ')}
          </span>
        ) : (
          <p className="vdo-missing">No fuel sensor data from this GPS box.</p>
        )}
      </div>
      <div className="vdo-fuel-bills">
        <span>Fuel bills logged · 30 days</span>
        <strong>{formatNum(bills)}</strong>
      </div>
      <p className="vdo-note">
        {!fluids.length
          ? 'Bills are the only fuel record of this truck.'
          : bills === 0
            ? 'Without bills, refuels can’t be matched to sensor readings for loss detection.'
            : bills == null
              ? 'Fuel bills appear once the vehicle’s receipt history is available.'
              : 'Open fuel history to match receipts with the sensor readings.'}
      </p>
    </section>
  );
}
