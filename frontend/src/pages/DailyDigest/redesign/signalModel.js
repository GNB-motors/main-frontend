import { plateKey } from './truckFilterModel';

/**
 * The "no live signal" panel of the digest: how many trucks are dark right
 * now, how many never sent any data, and how many trucks we can see at all.
 * A truck is counted once: plates are compared without spaces or case, so the
 * same truck listed twice — in one list or in both — is still one truck.
 */
export function signalBreakdown({ vehicles = [], neverReported = [] }) {
  const live = new Map();
  for (const vehicle of vehicles) {
    if (!vehicle) continue;
    const key = plateKey(vehicle.plate);
    if (!key || live.has(key)) continue;
    live.set(key, vehicle.status);
  }
  const never = new Set();
  for (const truck of neverReported) {
    if (!truck) continue;
    const key = plateKey(truck.reg);
    if (key) never.add(key);
  }
  const darkNow = [...live].filter(
    ([key, status]) => status === 'offline' && !never.has(key),
  ).length;
  const total = new Set([...live.keys(), ...never]).size;
  return {
    total,
    darkNow,
    never: never.size,
    noSignal: darkNow + never.size,
  };
}
