import {
  DASH,
  formatDuration,
  formatKm,
  formatNumber,
  formatIst,
} from '../../utils/redesign/format';
import { ChevronDown } from 'lucide-react';
import { todayReadings } from './vehicleCardReadings';

const DAY_MS = 86400000;
const IST_OFFSET_MS = 330 * 60000;
const istDayNumber = (time) => Math.floor((time + IST_OFFSET_MS) / DAY_MS);
const decimal = (n, unit) =>
  Number.isFinite(n) && n >= 0 ? `${formatNumber(n, { digits: 1 })} ${unit}` : DASH;
const estimated = (value, estimate) => (value !== DASH && estimate ? `≈ ${value}` : value);

function readingNote(reading) {
  return reading?.value != null && reading.at && reading.freshness !== 'live'
    ? `Last reading ${formatIst(reading.at, { withDate: true })}`
    : null;
}

export default function VehicleStats({ vehicle, now, health }) {
  const readings = now?.readings ?? {};
  const today = todayReadings(vehicle);
  const engine =
    readings.engineHours?.value != null
      ? readings.engineHours
      : { value: health?.engineRunHour, at: health?.pulledAt };
  const service = readings.service;
  const km = service?.distanceToServiceKm ?? health?.kmToService;
  const asOf = Date.parse(service?.asOf);
  const dueAt = Date.parse(health?.nextServiceDate);
  const todayDay = istDayNumber(Date.now());
  const days = Number.isFinite(service?.daysToService)
    ? service.daysToService - (Number.isFinite(asOf) ? todayDay - istDayNumber(asOf) : 0)
    : Number.isFinite(dueAt)
      ? istDayNumber(dueAt) - todayDay
      : null;
  const hasKm = Number.isFinite(km);
  const hasDays = Number.isFinite(days);
  const overdue = (hasKm && km < 0) || (hasDays && days < 0);
  const due = km === 0 || days === 0;
  const serviceStatus = overdue
    ? 'Overdue'
    : due
      ? 'Due now'
      : hasKm || hasDays
        ? 'Not due yet'
        : DASH;

  return (
    <div className="vehicle-statistics">
      <StatsSection
        title="More readings"
        empty={!Number.isFinite(readings.batteryVoltage?.value) && !Number.isFinite(engine.value)}
      >
        <Row
          label="Battery voltage"
          value={decimal(readings.batteryVoltage?.value, 'V')}
          note={readingNote(readings.batteryVoltage)}
        />
        <Row
          label="Total engine hours"
          value={decimal(engine.value, 'hrs')}
          note={readingNote(engine)}
        />
      </StatsSection>
      <StatsSection
        title="Today’s stats"
        empty={[
          today.distanceKm,
          today.idlingMin,
          today.stoppedMin,
          today.engineHours,
          today.fuelEfficiency,
        ].every((value) => value == null)}
      >
        <Row
          label="Distance driven"
          value={estimated(formatKm(today.distanceKm, { digits: 1 }), today.distanceEstimated)}
          note={today.distanceEstimated ? 'GPS estimate' : null}
        />
        <Row
          label="Engine on while stopped"
          value={estimated(formatDuration(today.idlingMin), today.idlingEstimated)}
          note={today.idlingEstimated ? 'GPS estimate' : null}
        />
        <Row
          label="Time stopped"
          value={estimated(formatDuration(today.stoppedMin), today.stoppedEstimated)}
          note={today.stoppedEstimated ? 'GPS estimate' : null}
        />
        <Row label="Engine hours today" value={decimal(today.engineHours, 'hrs')} />
        <Row label="Fuel economy" value={decimal(today.fuelEfficiency, 'km/L')} />
      </StatsSection>
      <StatsSection title="Service details" empty={!hasKm && !hasDays} emptyLabel="No schedule">
        <Row
          label="Distance to service"
          value={hasKm ? `${formatKm(Math.abs(km))}${km < 0 ? ' past due' : ''}` : DASH}
        />
        <Row
          label="Time to service"
          value={
            hasDays
              ? `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}${days < 0 ? ' overdue' : ''}`
              : DASH
          }
        />
        <Row label="Service status" value={serviceStatus} alert={overdue} />
      </StatsSection>
    </div>
  );
}

function StatsSection({ title, empty, emptyLabel = 'No data yet', children }) {
  const rows = <dl className="vehicle-data-rows">{children}</dl>;
  return empty ? (
    <details className="vehicle-stat-section">
      <summary>
        <span>{title}</span>
        <small>{emptyLabel}</small>
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      {rows}
    </details>
  ) : (
    <section className="vehicle-stat-section">
      <h3>{title}</h3>
      {rows}
    </section>
  );
}

function Row({ label, value, note, alert }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong className={alert ? 'vehicle-service-overdue' : undefined}>
          {value === DASH ? (
            <>
              <span aria-hidden="true">{DASH}</span>
              <span className="sr-only">No data</span>
            </>
          ) : (
            value
          )}
        </strong>
        {note ? <small>{note}</small> : null}
      </dd>
    </div>
  );
}
