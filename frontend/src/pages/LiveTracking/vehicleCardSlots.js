import { DASH, formatDuration, formatIst, formatKm } from '../../utils/redesign/format';
import { formatFuelValue, fuelUnitTitle } from '../../utils/liveView';
import { neverSent, notWorking, signalState, SIGNAL_STATE } from '../../utils/vehicleSignals';
import { cardSpeed, isOffline, isToday, todayReadings } from './vehicleCardReadings';
import { fuelTileValues } from './vehiclePanelModel';

/**
 * What stands in the three places of a card. Each is { text, title, empty }: a
 * place without a value says so in words and tells why, it is never a bare dash.
 */
const noData = (title) => ({ text: 'No data', title, empty: true });

export function speedSlot(vehicle) {
  const { text, estimated } = cardSpeed(vehicle);
  if (text !== DASH) return { text, estimated, title: estimated ? 'GPS estimate' : null };
  if (vehicle?.neverReported) return noData('This truck has not reported yet');
  if (!isOffline(vehicle) && notWorking(vehicle?.signals, 'speed')) {
    return { ...noData('The speed stays 0 while the truck drives'), text: 'Not working' };
  }
  return noData(isOffline(vehicle) ? 'Offline: no speed right now' : 'No speed in the last report');
}

export function distanceSlot(vehicle, now = Date.now()) {
  const { distanceKm, distanceEstimated } = todayReadings(vehicle, now);
  if (distanceKm != null) {
    return {
      text: formatKm(distanceKm, { digits: 1 }),
      estimated: distanceEstimated,
      title: distanceEstimated ? 'GPS estimate' : null,
    };
  }
  return noData(
    isToday(vehicle?.lastFixAt, now) ? 'Distance not known yet' : 'No report from this truck today',
  );
}

const FUEL_UNITS = { litres: 'L', pct: '%' };
const NO_FUEL = 'This GPS box does not send fuel';
const NO_FUEL_YET = 'No fuel reading yet';

/**
 * The third place: fuel. A truck whose box does not send it shows how long the
 * engine was on today instead. Decided by what this truck sends, so the fuel
 * level comes back by itself when a sensor starts to report.
 */
export function fuelSlot(vehicle, now = Date.now()) {
  const signals = vehicle?.signals;
  if (notWorking(signals, 'fuel')) {
    return {
      ...noData('The fuel level does not change while the truck drives'),
      text: 'Not working',
    };
  }
  const { main, reading: source } = fuelTileValues(vehicle?.readings);
  const reading = main
    ? { value: main.value, unit: FUEL_UNITS[main.kind] ?? null }
    : vehicle?.fuelReading;
  const text = formatFuelValue(reading);
  if (text !== DASH) {
    const late = signalState(signals, 'fuel') === SIGNAL_STATE.LATE && source?.at;
    return {
      text,
      title: late
        ? `Last reading ${formatIst(source.at, { withDate: true })}`
        : fuelUnitTitle(reading),
    };
  }
  const { engineHours, engineOnMin } = todayReadings(vehicle, now);
  const minutes = engineHours != null ? engineHours * 60 : engineOnMin;
  if (minutes != null && (!signals || neverSent(signals, 'fuel'))) {
    return {
      kind: 'engine',
      text: formatDuration(minutes),
      title: `Time with the engine key on today. ${signals ? NO_FUEL : NO_FUEL_YET}`,
    };
  }
  return noData(neverSent(signals, 'fuel') ? NO_FUEL : NO_FUEL_YET);
}
