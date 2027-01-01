/**
 * The rows of the Mileage & DEF tab: each truck's own counters first, its
 * full-tank cycles where the truck sent no fuel report. Pure.
 */
const plateOf = (row) =>
  String(row?.registrationNumber || '')
    .replace(/\s/g, '')
    .toUpperCase();
const known = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));

export const truckCount = (n) => `${n} truck${n === 1 ? '' : 's'}`;

function truckRow(truck, cycle) {
  const own = known(truck?.kmPerL);
  return {
    registrationNumber: truck?.registrationNumber ?? cycle?.registrationNumber,
    kmPerL: own ? truck.kmPerL : (cycle?.kmPerL ?? null),
    km: own ? truck.odometerKm : (cycle?.km ?? truck?.odometerKm ?? null),
    source: own ? 'TRUCK' : known(cycle?.kmPerL) ? 'FULL_TANK' : null,
    usualKmPerL: cycle?.usualKmPerL ?? null,
    hasData: Boolean(truck?.hasData),
    // The share is judged only for a truck that reports DEF: a zero from a
    // feed that never sends it is not a truck that used none.
    defPct: truck?.defReported === true ? (truck.defToFuelRatioPct ?? null) : null,
    defReported: truck?.defReported ?? null,
    defBand: truck?.defBand ?? null,
    defL: truck?.defConsumedL ?? null,
    defFuelL: truck?.defMatchedFuelL ?? null,
  };
}

/** Outside its band: which side, and what that usually means. */
function defFinding(row) {
  if (!known(row.defPct) || !row.defBand) return null;
  if (row.defPct < row.defBand.min) return 'Below the normal band; DEF may not be dosed.';
  if (row.defPct > row.defBand.max)
    return 'Above the normal band; check for a leak or a wrong reading.';
  return null;
}

export function mileageDefModel(data) {
  const cycles = new Map((data?.cycles ?? []).map((row) => [plateOf(row), row]));
  const rows = (data?.trucks ?? []).map((truck) => {
    const cycle = cycles.get(plateOf(truck));
    cycles.delete(plateOf(truck));
    return truckRow(truck, cycle);
  });
  for (const cycle of cycles.values()) rows.push(truckRow(null, cycle));

  const measured = rows.filter((row) => known(row.kmPerL));
  const judged = rows.filter((row) => known(row.defPct) && row.defBand);
  const outliers = judged
    .map((row) => ({ ...row, finding: defFinding(row) }))
    .filter((row) => row.finding)
    .sort((a, b) => b.defPct - a.defPct);
  return {
    trucks: rows.length,
    sentData: rows.filter((row) => row.hasData).length,
    measured,
    best: [...measured].sort((a, b) => b.kmPerL - a.kmPerL).slice(0, 10),
    worst: [...measured].sort((a, b) => a.kmPerL - b.kmPerL).slice(0, 10),
    defJudged: judged.length,
    defNotSent: rows.filter((row) => row.defReported === false).length,
    defOutliers: outliers,
  };
}

/** Why the period has no figure at all, in the owner's words. */
export function emptyMileageText({ trucks, sentData }) {
  if (!trucks) return 'No trucks to show for this selection.';
  if (!sentData) return 'No truck sent any reading for these dates.';
  return `${sentData} of ${truckCount(trucks)} sent readings, but none sent an engine fuel report or completed a full-tank cycle for these dates.`;
}
