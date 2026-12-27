import { formatKm, formatLitres, formatNum, timeAgo } from '../../utils/formatters';
import { missingSignalsText, neverSent, notWorking, signalState } from '../../utils/vehicleSignals';
import { numeric } from './panels/overview/referenceOverviewModel';

/**
 * What the header card of the Vehicle details page says.
 *
 * Every reading follows the signal states of the truck (utils/vehicleSignals):
 * never sent → no tile, late → the last value with its time, not believed →
 * "Not working". `signals` null (older backend) shows every tile as before.
 */

/** "Main gate, Plant A", else the coordinates, else null. */
export function locationOf(livePosition) {
  const { address, area, latitude, longitude } = livePosition || {};
  if (address || area) return address || area;
  return latitude != null && longitude != null
    ? `${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}`
    : null;
}

const levelText = (reading) => {
  if (reading.litres != null) return formatLitres(reading.litres);
  return reading.percent != null ? `${formatNum(reading.percent)}%` : '—';
};

/** One reading tile, or null when the box never sent the reading. */
function sensorTile({ signals, signal, value, at, noTime = 'Time not reported', ...tile }) {
  if (neverSent(signals, signal)) return null;
  if (notWorking(signals, signal)) {
    return {
      ...tile,
      pct: null,
      value: 'Not working',
      note: 'Stays the same while driving',
      late: true,
    };
  }
  return {
    ...tile,
    value,
    note: at ? `Read ${timeAgo(at)}` : noTime,
    late: signalState(signals, signal) === 'LATE',
  };
}

/** Next service: from the box, or from a service record someone entered. */
function serviceTile(signals, service) {
  const tile = { label: 'Next service', tab: 'service' };
  // The distance left is counted from the odometer, so it is as wrong as that is.
  if (notWorking(signals, 'service') || notWorking(signals, 'odometer')) {
    return { ...tile, value: '—', note: 'Odometer not working', late: true };
  }
  if (neverSent(signals, 'service') && service.km == null && service.days == null) return null;
  return {
    ...tile,
    value: service.km != null ? formatKm(service.km) : '—',
    note: service.label,
  };
}

/**
 * The tiles under the truck, in their fixed order.
 * @param {{ signals, overview, health, fuel, def, service, documents, driver }} input
 *   `service` is serviceState(); `fuel` and `def` come from fluidLevels().
 */
export function headerTiles({ signals, overview, health, fuel, def, service, documents, driver }) {
  const odometer = numeric(overview?.odometer?.value) ?? numeric(health?.canOdo);
  return [
    sensorTile({
      signals,
      signal: 'odometer',
      label: 'Odometer',
      value: odometer != null ? formatKm(odometer) : '—',
      at: overview?.odometer?.at,
      noTime: 'Last available reading',
      tab: 'telemetry',
    }),
    sensorTile({
      signals,
      signal: 'fuel',
      label: 'Diesel · sensor',
      value: levelText(fuel),
      at: fuel.at,
      pct: fuel.percent,
      tab: 'fuel',
    }),
    sensorTile({
      signals,
      signal: 'def',
      label: 'DEF · sensor',
      value: levelText(def),
      at: def.at,
      pct: def.percent,
      tab: 'fuel',
    }),
    serviceTile(signals, service),
    {
      label: 'Documents',
      value: Array.isArray(documents)
        ? `${new Set(documents.map((doc) => doc.docType)).size} on file`
        : '—',
      note: 'Recorded document types',
      tab: 'documents',
    },
    {
      label: 'Assigned driver',
      value: driver?.name || 'Not assigned',
      note: driver ? driver.mobileNumber || 'No phone number' : 'Assign a driver',
      tab: 'drivers',
    },
  ].filter(Boolean);
}

/** The sentences of the line above the truck; what the box never sends is said once, here. */
export function noticeText({ signals, view, fuel, documents }) {
  const missing = missingSignalsText(signals);
  let fuelText = null;
  if (notWorking(signals, 'fuel')) fuelText = 'The fuel sensor is not working.';
  else if (!neverSent(signals, 'fuel')) {
    fuelText = fuel.at
      ? `Fuel sensor last reported ${timeAgo(fuel.at)}.`
      : 'Fuel sensor time not reported.';
  }
  return [
    view.lastFixAt
      ? `Position last reported ${timeAgo(view.lastFixAt)}.`
      : 'Position time not reported.',
    fuelText,
    missing ? `${missing}.` : null,
    Array.isArray(documents) && !documents.length ? 'No documents on record.' : null,
  ]
    .filter(Boolean)
    .join(' ');
}
