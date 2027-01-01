import { useEffect, useMemo, useState } from 'react';
import { countVehiclesByStatus } from './vehicleStatus.js';
import { viewOf } from '../../utils/liveView.js';
import { normalizeManufacturer, vehicleBucket } from './manufacturerFilters.js';
import { filterBySelection } from './trackLegendModel.js';

export default function useFleetVehicles({
  rawPositions,
  vehiclesMeta,
  filter,
  searchQuery,
  selectedId,
  selectedManufacturers = [],
  statusSelection = null,
  makeSelection = null,
}) {
  // A fix ages into "offline" without a new row arriving, so re-read the view
  // once a minute (the rule itself lives in the backend's liveVehicleView).
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  // Build Unified Vehicles List
  const vehicles = useMemo(() => {
    if (!Array.isArray(rawPositions) || rawPositions.length === 0) return [];

    return rawPositions
      .map((p) => {
        const reg = (p.registrationNumber || '').toUpperCase().trim();
        if (!reg) return null;
        const cleanReg = reg.replace(/\s+/g, '');
        // Master fields come joined on the row (backend positionsMaster); the
        // picker list is only a fallback for an older backend.
        const master = p.vehicle || null;
        const meta = master ? {} : vehiclesMeta[cleanReg] || vehiclesMeta[reg] || {};
        const view = viewOf(p, nowMs);
        const lat = view.hasPosition ? Number(p.latitude) : null;
        const lng = view.hasPosition ? Number(p.longitude) : null;
        const fuel =
          p.fuel ||
          (p.primaryFuelLevel != null
            ? {
                value: Number(Number(p.primaryFuelLevel).toFixed(1)),
                unit: p.fuelLevelUnit === 'litres' ? 'L' : null,
              }
            : null);
        const ago = view.ageMin == null ? null : Math.round(view.ageMin);

        return {
          id: `live-${cleanReg}`,
          plate: reg,
          vehicleId: master?.vehicleId || meta._id || null,
          // WheelsEye is a GPS vendor, not a make: the truck keeps its chassis
          // make in the make filter; the vendor travels separately as provider.
          manufacturer: normalizeManufacturer(
            master ? master.manufacturer : meta.manufacturer || meta.make,
          ),
          provider: p.provider || null,
          // What its GPS box sends, per signal (utils/vehicleSignals.js); null = not known.
          signals: p.signals ?? null,
          gpsBox: p.gpsBox ?? null,
          // A WheelsEye truck the owner has not added to Vehicles yet (no chassis
          // from WheelsEye): shown, but flagged so the owner adds it.
          inVehicleList: p.inVehicleList !== false,
          model: (master ? master.model : meta.model) || null,
          vin: (master ? master.chassisNumber : meta.chassisNumber) || p.vin || null,
          manufactureYear: master ? master.manufactureYear : (meta.manufactureYear ?? null),
          driver: p.driver || null,
          status: view.status,
          neverReported: !p.eventDateTime,
          freshness: view.freshness,
          live: !view.isOffline,
          // "has a position" draws the marker; "GPS fix" means a CURRENT one (DC-11).
          hasFix: view.hasPosition,
          hasGpsFix: view.hasGpsFix,
          lat,
          lng,
          // A vehicle's assigned branch is not its current GPS location.
          area: typeof p.address === 'string' ? p.address.trim() || null : null,
          // An old fix's speed and ignition are not facts about now (DC-10).
          speed: view.speedKmh,
          cardActivity: p.cardActivity ?? null,
          fuel: fuel ? fuel.value : null,
          fuelReading: fuel,
          readings: p.readings ?? null,
          fuelUnit: fuel ? fuel.unit : null,
          defLevel: p.defLevel ?? null,
          defUnit: p.defLevelUnit || null,
          ignition: view.ignition === true ? 'ON' : view.ignition === false ? 'OFF' : '—',
          gps: view.hasGpsFix ? 'Fix' : view.hasPosition ? 'Last known' : 'No fix',
          ago,
          lastFixAt: view.lastFixAt,
          eventDateTime: p.eventDateTime || null,
          courseDegrees: p.courseDegrees != null ? p.courseDegrees : null,
          odo: p.odometer ?? null,
        };
      })
      .filter(Boolean);
  }, [rawPositions, vehiclesMeta, nowMs]);

  // Vehicle by ID map
  const byId = useMemo(() => {
    const map = {};
    vehicles.forEach((v) => {
      map[v.id] = v;
      map[v.plate] = v;
    });
    return map;
  }, [vehicles]);

  // Only the source/make buckets this fleet actually has (audit DC-06).
  // Grouped by telematics source: WheelsEye-fed trucks collapse into one
  // 'WheelsEye' bucket; FleetEdge/iALERT rows keep their make.
  const manufacturers = useMemo(() => {
    const names = new Set();
    const liveRegs = new Set();
    vehicles.forEach((v) => {
      const bucket = vehicleBucket(v);
      if (bucket && bucket !== 'Unclassified') names.add(bucket);
      if (v.plate) liveRegs.add(v.plate.replace(/\s+/g, '').toUpperCase());
    });
    // A metadata-only make (a master vehicle not yet reporting a live row) stays
    // selectable as a "future" choice. But when the vehicle IS live its row is
    // already represented by its source bucket above, so skip its raw make —
    // otherwise a WheelsEye-fed truck of an OEM-feed-less make (e.g. a Mahindra
    // on a WheelsEye tracker) spawns a permanently-empty make chip next to the
    // WheelsEye bucket it actually lives in, whose count can never leave zero.
    Object.entries(vehiclesMeta).forEach(([reg, meta]) => {
      if (liveRegs.has(reg.replace(/\s+/g, '').toUpperCase())) return;
      const name = normalizeManufacturer(meta.manufacturer || meta.make);
      if (name) names.add(name);
    });
    return [...names];
  }, [vehicles, vehiclesMeta]);

  // The legend filters by a SET of makes and a SET of statuses. The old
  // single-value filters are still honoured when no set is given.
  const scopedVehicles = useMemo(() => {
    if (makeSelection) {
      return filterBySelection(vehicles, makeSelection, vehicleBucket);
    }
    return vehicles.filter(
      (v) => selectedManufacturers.length === 0 || selectedManufacturers.includes(vehicleBucket(v)),
    );
  }, [vehicles, selectedManufacturers, makeSelection]);

  // Counts for the connected status bar cards matching WheelsEye standard
  const counts = useMemo(() => countVehiclesByStatus(scopedVehicles), [scopedVehicles]);

  // The legend always shows the WHOLE fleet, so a count never changes just
  // because a filter is on. (audit: the legend must not lie about fleet size)
  const fleetCounts = useMemo(() => countVehiclesByStatus(vehicles), [vehicles]);

  // Filtered vehicles according to the active top status card
  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byStatus = statusSelection
      ? filterBySelection(scopedVehicles, statusSelection, (v) => v.status)
      : scopedVehicles.filter((v) =>
          filter === 'all' ? true : filter === 'gps' ? v.live : v.status === filter,
        );
    if (!q) return byStatus;
    return byStatus.filter(
      (v) =>
        v.plate.toLowerCase().includes(q) ||
        (v.model || '').toLowerCase().includes(q) ||
        (v.manufacturer || '').toLowerCase().includes(q) ||
        (v.vin || '').toLowerCase().includes(q) ||
        (v.area || '').toLowerCase().includes(q),
    );
  }, [scopedVehicles, filter, searchQuery, statusSelection]);

  // A selection outside the visible scope must not keep an unexplained map marker.
  const selectedVehicle =
    selectedId && filteredVehicles.some((v) => v.id === selectedId) ? byId[selectedId] : null;
  const mapVehicles = useMemo(
    () =>
      filteredVehicles.filter(
        (v) =>
          v.hasFix &&
          Number.isFinite(v.lat) &&
          Number.isFinite(v.lng) &&
          Math.abs(v.lat) <= 90 &&
          Math.abs(v.lng) <= 180,
      ),
    [filteredVehicles],
  );

  return {
    vehicles,
    counts,
    fleetCounts,
    filteredVehicles,
    selectedVehicle,
    mapVehicles,
    manufacturers,
  };
}
