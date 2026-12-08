const SOURCES = [
  { value: 'FLEETEDGE', label: 'Tata FleetEdge' },
  { value: 'IALERT', label: 'Ashok Leyland iALERT' },
  { value: 'WHEELSEYE', label: 'WheelsEye' },
];
const valid = (value) => SOURCES.some((option) => option.value === value);
const plate = (value) =>
  String(value || '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase();

/** Older ledgers omit sources; the existing live feed identifies the actual vendor. */
export function withLedgerSources(data, positions) {
  const byPlate = new Map();
  for (const position of positions || []) {
    const vendor = position.provider || position.account?.vendor || 'FLEETEDGE';
    if (valid(vendor)) byPlate.set(plate(position.registrationNumber), vendor);
  }
  const vehicles = (data.vehicles || []).map((vehicle) => ({
    ...vehicle,
    source: valid(vehicle.source)
      ? vehicle.source
      : byPlate.get(plate(vehicle.registrationNumber)) || null,
  }));
  // Intersect with ledger rows: live-map trucks outside the authorized ledger
  // cannot add choices or change its totals.
  const present = new Set(vehicles.map((vehicle) => vehicle.source));
  return { ...data, vehicles, sources: SOURCES.filter((option) => present.has(option.value)) };
}

/** Scope the full ledger locally so this also works before source query support is deployed. */
export function ledgerForSource(data, source) {
  if (!source) return data;
  const vehicles = (data.vehicles || []).filter((vehicle) => vehicle.source === source);
  const withData = vehicles.filter((vehicle) => vehicle.status !== 'NO_DATA');
  const claimsTracked = vehicles.some((vehicle) => vehicle.claimsTracked);
  const sum = (key, rows = withData) => {
    const values = rows.map((vehicle) => vehicle[key]).filter((value) => value != null);
    return values.length
      ? Math.round(values.reduce((total, value) => total + value, 0) * 10) / 10
      : null;
  };
  const dosed = withData.filter((vehicle) => vehicle.dosingRatioPct != null);
  const diesel = sum('fuelUsedL', dosed);
  const def = sum('telemetryDefL', dosed);
  return {
    ...data,
    vehicles,
    claimsTracked,
    totals: {
      vehicles: vehicles.length,
      withData: withData.length,
      flagged: vehicles.filter((vehicle) => vehicle.status === 'FLAGGED').length,
      claimedAdblueL: claimsTracked ? sum('claimedAdblueL') : null,
      telemetryDefL: sum('telemetryDefL'),
      sensorFillL: sum('sensorFillL'),
      dosingRatioPct: diesel > 0 && def != null ? Math.round((def / diesel) * 1000) / 10 : null,
    },
  };
}
