import { formatNum } from '../../../utils/formatters';
import { formatDateTimeIST } from '../../../utils/dateUtils';
import { litresText, readingAge, validDate } from './fuelReadings';

/** One tank: the level with its time, or that the sensor does not work. */
export default function TankLevel({ label, reading, capacity, broken = false }) {
  if (broken) {
    return (
      <div className="vfuel-tank">
        <div className="vfuel-between">
          <span>{label}</span>
        </div>
        <div className="vfuel-figure">
          <strong>Not working</strong>
        </div>
        <p className="vfuel-warning">
          The sensor shows the same level while the truck drives. Have it checked.
        </p>
      </div>
    );
  }
  const age = readingAge(reading.at);
  const stale = age != null && age >= 1;
  const pct =
    reading.percent ??
    (reading.litres != null && capacity > 0 ? (reading.litres / capacity) * 100 : null);
  return (
    <div className="vfuel-tank">
      <div className="vfuel-between">
        <span>{label}</span>
        <small>{capacity > 0 ? `${formatNum(capacity)} L tank` : 'Capacity not recorded'}</small>
      </div>
      <div className="vfuel-figure">
        <strong>{litresText(reading.litres)}</strong>
        <span>{pct != null ? `${formatNum(pct)}%` : 'Percentage unavailable'}</span>
      </div>
      <div
        className="vfuel-level"
        aria-label={
          pct != null ? `${label} ${formatNum(pct)} percent` : `${label} level unavailable`
        }
      >
        <span
          className={stale ? 'vfuel-level--stale' : ''}
          style={{ width: `${Math.max(0, Math.min(100, pct ?? 0))}%` }}
        />
      </div>
      <p className={stale ? 'vfuel-warning' : ''}>
        {validDate(reading.at)
          ? `Sensor reading · ${formatDateTimeIST(reading.at)}${stale ? ` · ${age} days old` : ''}`
          : 'Sensor timestamp unavailable'}
      </p>
      <p>
        {reading.litresBasis === 'SENSOR_LITRES'
          ? 'Tank sensor · litres'
          : reading.litresBasis === 'SENSOR_PERCENT_X_CAPACITY'
            ? 'Tank sensor · percentage converted using reported capacity'
            : 'Tank sensor · no litre reading available'}
      </p>
    </div>
  );
}
