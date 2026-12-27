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
import { missingSignalsText, neverSent, notWorking } from '../../utils/vehicleSignals';
import { cardSpeed, isOffline } from './vehicleCardReadings';

const NOT_WORKING = 'Not working';

export default function VehicleReadingTiles({ now, vehicle }) {
  const readings = now?.readings ?? {};
  const view = now?.view ?? {};
  const signals = vehicle?.signals;
  const missing = missingSignalsText(signals);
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
  // A box that never sent a signal has no tile for it; the line below names them.
  const hidden = (signal, value) => value === DASH && neverSent(signals, signal);
  const odometerValue = formatKm(readings.odometerKm?.value);

  return (
    <section className="vehicle-readings" aria-label="Live vehicle information">
      <dl className="vehicle-reading-grid">
        <Tile
          icon={<Gauge size={16} aria-hidden="true" />}
          label="Speed"
          value={speed.text}
          detail={speed.estimated ? 'GPS estimate' : null}
          empty={vehicle && isOffline(vehicle) ? 'Truck is offline' : undefined}
          stuck={speed.text === DASH && !isOffline(vehicle) && notWorking(signals, 'speed')}
        />
        {hidden('odometer', odometerValue) ? null : (
          <Tile
            icon={<Route size={16} aria-hidden="true" />}
            label="Odometer"
            value={odometerValue}
            reading={readings.odometerKm}
            stuck={notWorking(signals, 'odometer')}
          />
        )}
        {hidden('fuel', fuelValue) ? null : (
          <Tile
            icon={<Fuel size={16} aria-hidden="true" />}
            label="Fuel level"
            tone="fuel"
            value={fuelValue}
            detail={fuelDetail}
            reading={fuel.reading}
            stuck={notWorking(signals, 'fuel')}
          />
        )}
        {hidden('def', hasDef ? '' : DASH) ? null : (
          <Tile
            icon={<Droplet size={16} aria-hidden="true" />}
            label="AdBlue (DEF)"
            tone="def"
            value={hasDef ? formatPct(defValue) : DASH}
            detail={hasDef ? def.secondary : null}
            note={hasDef && def.learned ? 'Litres estimated from AdBlue refills' : null}
            reading={def.reading}
            stuck={notWorking(signals, 'def')}
          />
        )}
      </dl>
      {missing ? <p className="vehicle-reading-note">{missing}</p> : null}
    </section>
  );
}

function Tile({ icon, label, value, detail, note, reading, tone, stuck, empty }) {
  const age = effectiveFreshness(reading?.freshness, reading?.ageMin);
  const old = age === 'stale' || age === 'never' || age === 'not_learned';
  const missing = value === DASH;
  const measured = !missing && !stuck && reading?.at && (old || label === 'Odometer');

  return (
    <div className="vehicle-reading" data-tone={tone} data-empty={missing || stuck || undefined}>
      <dt>
        {icon}
        {label}
      </dt>
      <dd>
        <strong>
          {missing && !stuck ? <span aria-hidden="true">{DASH}</span> : stuck ? NOT_WORKING : value}
        </strong>
        {missing && !stuck ? <small>{empty ?? 'No reading yet'}</small> : null}
        {/* The number a dead sensor stands at, so nobody reads it as today's. */}
        {stuck && !missing ? <small>Stands at {value}</small> : null}
        {!stuck && detail ? <small>{detail}</small> : null}
        {!stuck && note ? <small>{note}</small> : null}
        {measured ? <small>Last reading {formatIst(reading.at, { withDate: true })}</small> : null}
      </dd>
    </div>
  );
}
