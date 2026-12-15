import { formatKm, formatLitres, formatNum } from '../../../../utils/formatters';
import CardHead from './CardHead';

/**
 * TodayCard — Live daily operational vitals.
 *
 * Shows real-time distance run today, fuel consumed today, engine running vs idling,
 * and hardware health (battery voltage and GPS satellite lock).
 */
export default function TodayCard({ health, livePosition }) {
  const today = health?.today || {};
  const batteryV = health?.batteryVoltage;
  const isBatteryLow =
    batteryV != null ? (batteryV < 16 ? batteryV < 11.8 : batteryV < 23.5) : false;
  const batteryTone = isBatteryLow ? 'warn' : 'ok';

  // A figure the backend did not send stays unknown — it never becomes 0.
  const kmToday = today.distanceKm ?? null;
  const fuelToday = today.fuelBurnedL ?? null;
  const runH = today.engineHours ?? null;
  const idleMin = today.idlingDurationMin ?? null;

  const todayMileage = kmToday > 0 && fuelToday > 0 ? (kmToday / fuelToday).toFixed(2) : null;

  const viewStatus = livePosition?.view?.status ?? null;
  const isMoving =
    viewStatus === 'moving' || (livePosition?.speed != null && livePosition.speed > 0);

  return (
    <section className="v360-card">
      <CardHead
        title="Today's Shift"
        action={
          batteryV != null ? (
            <span className={`v360-pill v360-pill--${batteryTone}`}>
              <span className="v360-pill-dot" aria-hidden="true" />
              {batteryV}V Battery
            </span>
          ) : (
            <span className="v360-pill v360-pill--grey">
              <span className="v360-pill-dot" aria-hidden="true" />
              Battery —
            </span>
          )
        }
      />

      <p className="v360-figure">
        <span className="v360-figure-value">{kmToday != null ? formatKm(kmToday) : '—'}</span>
        <span className="v360-figure-note">
          {todayMileage
            ? `${todayMileage} km/L shift economy`
            : isMoving
              ? 'in transit'
              : viewStatus === 'stopped'
                ? 'stopped'
                : ''}
        </span>
      </p>

      <dl className="v360-kv" style={{ marginTop: 10 }}>
        <dt>Fuel burned</dt>
        <dd>{fuelToday != null ? formatLitres(fuelToday) : '—'}</dd>
        <dt>Engine running</dt>
        <dd>{runH != null ? `${formatNum(runH, { decimals: 1 })} h` : '—'}</dd>
        <dt>Idling time</dt>
        <dd>{idleMin != null ? `${formatNum(idleMin)} min` : '—'}</dd>
        <dt>GPS fix</dt>
        <dd>{livePosition?.view?.hasGpsFix ? 'Yes' : '—'}</dd>
      </dl>
    </section>
  );
}
