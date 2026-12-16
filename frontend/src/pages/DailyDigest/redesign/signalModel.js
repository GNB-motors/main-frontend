import { plateKey } from './truckFilterModel';

/**
 * The "no live signal" panel of the digest: how many trucks are dark right
 * now, how many never sent any data, and how many trucks we can see at all.
 * A truck that is dark is never counted twice as "never reported".
 */
export function signalBreakdown({ vehicles = [], neverReported = [] }) {
  const dark = new Set();
  let total = 0;
  for (const vehicle of vehicles) {
    if (!vehicle) continue;
    total += 1;
    if (vehicle.status === 'offline') dark.add(plateKey(vehicle.plate));
  }
  const never = neverReported.filter((truck) => !dark.has(plateKey(truck.reg)));
  return {
    total,
    darkNow: dark.size,
    never: never.length,
    noSignal: dark.size + never.length,
  };
}
