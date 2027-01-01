import { formatNum, timeAgo } from '../../utils/formatters';
import { viewOf } from '../../utils/liveView';
import { providerLabel } from './vehicle360Provider';
import { vehicleAxles } from './vehicleAxles';

const UNKNOWN = 'UNKNOWN';

/** The recorded category; the classifier writes UNKNOWN when it does not know the model. */
export function categoryOf({ fleetMaster, fleetEdge, ialert } = {}) {
  const known = [fleetMaster?.vehicleCategory, fleetEdge?.vehicleType, ialert?.vehicleType].find(
    (value) => value && String(value).toUpperCase() !== UNKNOWN,
  );
  return known || null;
}

function axlesText(vehicle) {
  const count = vehicleAxles(vehicle);
  const axleClass = vehicle?.axleClass;
  if (count == null) return axleClass || null;
  return /\d\s*[x×]\s*\d/i.test(axleClass || '') ? `${count} (${axleClass})` : `${count}`;
}

/** The GPS boxes. An older backend sends no list: the page then knows one provider. */
function devicesOf({ trackingDevices, telematicsProvider, ialert, livePosition }) {
  if (Array.isArray(trackingDevices)) return trackingDevices;
  if (!telematicsProvider) return [];
  return [
    {
      provider: telematicsProvider,
      // The only device number this backend knows is the one of the iALERT box.
      deviceId: telematicsProvider === 'IALERT' ? ialert?.obuId : null,
      lastReportedAt: viewOf(livePosition).lastFixAt,
    },
  ];
}

const filled = (rows) => rows.filter(([, value]) => value != null && value !== '');

/**
 * Every recorded fact about the truck, once: the vehicle, its registration and
 * its GPS box(es). A fact nobody recorded has no row, except the category, which
 * the owner can set.
 */
export function vehicleDetailGroups(profile, reg) {
  const { fleetMaster: vehicle, fleetEdge, ialert } = profile;
  const devices = devicesOf(profile);
  return [
    {
      title: 'Vehicle',
      rows: [
        ...filled([
          [
            'Manufacturer',
            vehicle?.manufacturer || fleetEdge?.manufacturer || (ialert ? 'Ashok Leyland' : null),
          ],
          ['Model', vehicle?.model || ialert?.vehicleModel || fleetEdge?.vehicleModel],
        ]),
        ['Category', categoryOf(profile)],
        ...filled([
          ['Axles', axlesText(vehicle)],
          ['Body', vehicle?.bodyType],
          ['Gross mass', vehicle?.gvm ? `${formatNum(vehicle.gvm)} kg` : null],
          ['Year', vehicle?.manufactureYear],
          [
            'Emission norm',
            fleetEdge?.emissionNorm || ialert?.emissionNorm || (ialert?.isBs6 ? 'BS VI' : null),
          ],
          ['Line of business', fleetEdge?.lobName],
        ]),
      ],
    },
    {
      title: 'Registration',
      rows: filled([
        ['Plate', reg],
        ['State', vehicle?.registrationState],
        ['Chassis / VIN', vehicle?.chassisNumber || fleetEdge?.vin || ialert?.vin],
      ]),
    },
    ...devices.map((device, index) => ({
      title: devices.length > 1 ? `Tracking device ${index + 1}` : 'Tracking device',
      rows: filled([
        ['Provider', providerLabel(device.provider)],
        ['Device ID', device.deviceId],
        ['Last reading', device.lastReportedAt ? timeAgo(device.lastReportedAt) : 'No reading yet'],
      ]),
    })),
  ].filter((group) => group.rows.length);
}
