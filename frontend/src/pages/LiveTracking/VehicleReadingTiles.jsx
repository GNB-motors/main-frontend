import { Droplet, Fuel, Gauge, Route } from 'lucide-react';
import {
  DASH,
  formatIst,
  formatKm,
  formatL,
  formatNumber,
  formatPct,
} from '../../utils/redesign/format';
import { defTileValues, fuelTileValues } from './vehiclePanelModel';
import { effectiveFreshness } from '../../utils/redesign/freshness';
import { cardSpeed, isWheelsEye } from './vehicleCardReadings';

export default function VehicleReadingTiles({ now, vehicle }) {
  const readings = now?.readings ?? {};
  const view = now?.view ?? {};
  const wheelsEye = isWheelsEye(vehicle);
  const fuel = fuelTileValues(readings);
  const def = defTileValues(readings);
  const speed = cardSpeed(vehicle ?? { speed: view.speedKmh, status: view.status });
  const tank = readings.fuel?.tankL;
  const percent = readings.fuel?.pct?.value;
  const fuelValue =
    fuel.main?.kind === 'litres'
      ? formatL(fuel.main.value)
      : fuel.main?.kind === 'pct'
        ? formatPct(fuel.main.value)
        : fuel.main
          ? formatNumber(fuel.main.value, { digits: 1 })
          : DASH;
  const percentAgrees =
    Number.isFinite(percent) &&
    percent >= 0 &&
    percent <= 100 &&
    Math.abs(percent - (100 * fuel.main?.value) / tank) <= 5;
  const fuelDetail =
    fuel.main?.kind === 'litres' && tank > 0 && fuel.main.value <= tank
      ? `of ${formatL(tank)}${percentAgrees ? ` · ${formatPct(percent)}` : ''}`
      : fuel.main?.kind === 'unitless'
        ? 'Fuel unit unknown'
        : null;
  const defValue = def.main?.value;
  const hasDef = Number.isFinite(defValue) && defValue >= 0 && defValue <= 100;

  return (
    <section className="vehicle-readings" aria-label="Live vehicle information">
      <h3>Live readings</h3>
      <dl className="vehicle-reading-grid">
        <Tile
          icon={<Gauge size={16} aria-hidden="true" />}
          label="Speed"
          value={speed.text}
          detail={speed.estimated ? 'GPS estimate' : null}
        />
        <Tile
          icon={<Route size={16} aria-hidden="true" />}
          label="Odometer"
          value={formatKm(readings.odometerKm?.value)}
          reading={readings.odometerKm}
        />
        <Tile
          icon={<Fuel size={16} aria-hidden="true" />}
          label="Fuel level"
          tone="fuel"
          value={wheelsEye ? DASH : fuelValue}
          detail={wheelsEye ? null : fuelDetail}
          reading={wheelsEye ? null : fuel.reading}
        />
        <Tile
          icon={<Droplet size={16} aria-hidden="true" />}
          label="AdBlue (DEF)"
          tone="def"
          value={hasDef ? formatPct(defValue) : DASH}
          detail={hasDef ? def.secondary : null}
          note={hasDef && def.learned ? 'Litres estimated from AdBlue refills' : null}
          reading={def.reading}
        />
      </dl>
      {wheelsEye ? <p className="vehicle-reading-note">WheelsEye doesn’t send fuel data</p> : null}
    </section>
  );
}

function Tile({ icon, label, value, detail, note, reading, tone }) {
  const age = effectiveFreshness(reading?.freshness, reading?.ageMin);
  const old = age === 'stale' || age === 'never' || age === 'not_learned';
  const measured = value !== DASH && reading?.at && (old || label === 'Odometer');

  return (
    <div className="vehicle-reading" data-tone={tone} data-empty={value === DASH || undefined}>
      <dt>
        {icon}
        {label}
      </dt>
      <dd>
        <strong>
          {value === DASH ? (
            <>
              <span aria-hidden="true">{DASH}</span>
              <span className="sr-only">No reading yet</span>
            </>
          ) : (
            value
          )}
        </strong>
        {detail ? <small>{detail}</small> : null}
        {note ? <small>{note}</small> : null}
        {measured ? <small>Last reading {formatIst(reading.at, { withDate: true })}</small> : null}
      </dd>
    </div>
  );
}
