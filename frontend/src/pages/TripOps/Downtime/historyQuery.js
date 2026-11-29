/**
 * The query the History tab sends to GET /downtime. Dates are IST calendar days
 * from date inputs; the day boundaries are IST, not UTC. Pure; tested in
 * historyQuery.test.js.
 */
export function historyQuery({ vehicleId, from, to }, cursor, limit = 25) {
  return {
    limit,
    ...(vehicleId ? { vehicleId } : {}),
    ...(from ? { from: new Date(`${from}T00:00:00+05:30`).toISOString() } : {}),
    ...(to ? { to: new Date(`${to}T23:59:59.999+05:30`).toISOString() } : {}),
    ...(cursor ? { cursor } : {}),
  };
}
