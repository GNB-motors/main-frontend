const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const round = (v, digits) => (v == null ? null : Number(v.toFixed(digits)));
const sum = (list, key) => list.reduce((total, row) => total + row[key], 0);

/**
 * The figures above the telematics table. Fleet km/L is distance over diesel
 * of the trucks that have a km/L, each truck's km taken as its km/L × its
 * litres: the API pairs litres with the km of the same days, so a day whose
 * fuel is not in yet (today) adds no km without its litres. Never an
 * unweighted average of per-truck km/L. Loaded and empty are summed only over
 * trucks whose trip legs were measured.
 */
export default function telematicsSummary(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const paired = list.filter((r) => finite(r.kmPerL) && finite(r.fuelL) && r.fuelL > 0);
  const gpsPaired = list.filter((r) => finite(r.gpsKmPerL) && finite(r.fuelL) && r.fuelL > 0);
  const pairedKm = (group, key) => group.reduce((total, r) => total + r[key] * r.fuelL, 0);
  const withOdo = list.filter((r) => finite(r.odometerKm));
  const withBoth = withOdo.filter((r) => finite(r.gpsKm));
  const splits = list.filter((r) => finite(r.loadedKm) && finite(r.emptyKm));
  const fuel = sum(paired, 'fuelL');
  const odometerKm = withOdo.length ? sum(withOdo, 'odometerKm') : null;
  const bothOdo = sum(withBoth, 'odometerKm');
  const loadedKm = sum(splits, 'loadedKm');
  const emptyKm = sum(splits, 'emptyKm');
  const otherKm = splits.reduce((total, r) => total + (finite(r.otherKm) ? r.otherKm : 0), 0);
  const now = {};
  for (const r of list) {
    const state = r.currentLoad?.state || 'NO_TRIP';
    now[state] = (now[state] || 0) + 1;
  }
  return {
    trucks: list.length,
    silent: list.filter((r) => !r.hasData).length,
    measuredTrucks: paired.length,
    kmPerL: paired.length ? round(pairedKm(paired, 'kmPerL') / fuel, 2) : null,
    gpsKmPerL: gpsPaired.length
      ? round(pairedKm(gpsPaired, 'gpsKmPerL') / sum(gpsPaired, 'fuelL'), 2)
      : null,
    odometerKm: odometerKm == null ? null : round(odometerKm, 0),
    gpsKm: withBoth.length ? round(sum(withBoth, 'gpsKm'), 0) : null,
    gpsShare: bothOdo > 0 ? round(sum(withBoth, 'gpsKm') / bothOdo, 2) : null,
    split: splits.length
      ? {
          trucks: splits.length,
          loadedKm: round(loadedKm, 0),
          emptyKm: round(emptyKm, 0),
          otherKm: round(otherKm, 0),
          loadedShare: round(loadedKm / (loadedKm + emptyKm + otherKm || 1), 2),
        }
      : null,
    now,
  };
}
