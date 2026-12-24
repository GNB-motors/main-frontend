import { num } from './mileageNumbers';
import { fillExplanation, reconciliationExplanation } from './fillExplanations';

/**
 * Pure mapping for the /mileage hub: backend rows → what the tabs and the
 * detail drawer render. Nothing here invents a value — a missing field stays
 * null and the UI shows "—".
 */

/**
 * One fill as the owner reads it: the unified feed's verificationStatus, with
 * a flagged bill split by which way it is wrong. Labels and tones live in the
 * vocabulary layer (group `refuel`).
 */
export function refuelResult(status, tankMinusBillL = null) {
  switch (status) {
    case 'VERIFIED':
      return 'BILL_MATCHES';
    case 'FLAGGED':
      return num(tankMinusBillL) > 0 ? 'BILL_TOO_LOW' : 'BILL_TOO_HIGH';
    case 'UNVERIFIED':
      return 'BILL_MISSING';
    case 'SLIP_ONLY':
      return 'NO_TANK_READING';
    case 'SENSOR_GLITCH':
      return 'GAUGE_JUMP';
    case 'UNASSESSED':
      return 'COMPARISON_UNAVAILABLE';
    default:
      return null;
  }
}

/** Fill-list chips → the feed's `status` param and the `meta` count each reads. */
export const REFUEL_CHIPS = [
  {
    key: 'all',
    label: 'All fills',
    count: (m) => m.verified + m.flagged + m.unverified + m.slipOnly + (m.unassessed || 0),
  },
  { key: 'verified', label: 'Bill matches', count: (m) => m.verified },
  { key: 'flagged', label: 'Needs checking', count: (m) => m.flagged },
  { key: 'unverified', label: 'Bill missing', count: (m) => m.unverified },
  { key: 'slip_only', label: 'No tank reading', count: (m) => m.slipOnly },
  { key: 'unassessed', label: 'Comparison unavailable', count: (m) => m.unassessed || 0 },
  // Glitches are never in "All fills" or any total; only listed when asked for.
  { key: 'sensor_glitch', label: 'Gauge jumps', count: (m) => m.sensorGlitch },
];

/** /fuel-comparison/records status → the same plain-word fill result. */
export const RECONCILIATION_RESULT = {
  CLEAN: 'BILL_MATCHES',
  FLAGGED: 'BILL_TOO_HIGH',
  REVIEW: 'BILL_TOO_LOW',
  UNAVAILABLE: 'COMPARISON_UNAVAILABLE',
};

/** Where a bill's odometer reading came from, in plain words. */
export const ODOMETER_SOURCE = {
  FLEETEDGE: 'Truck tracker',
  OCR: 'Odometer photo',
  MANUAL: null,
};

function effectiveRate(slip) {
  if (!slip) return { value: null, provenance: null };
  if (num(slip.rate)) return { value: num(slip.rate), provenance: 'BILL' };
  if (num(slip.totalAmount) && num(slip.litres)) {
    return { value: num(slip.totalAmount) / num(slip.litres), provenance: 'CALCULATED' };
  }
  return { value: null, provenance: null };
}

/** One /fuel-logs/unified row → Live table row. */
export function mapUnifiedRow(row) {
  const slip = row.slip || null;
  const sensor = row.sensor || null;
  const slipLocation =
    slip?.location && String(slip.location).trim() !== '-' ? String(slip.location).trim() : null;
  // Only typed fuel pumps supply saved names. Receipt station names and
  // addresses remain separate; neither can rename a saved pump.
  const place =
    row.place?.hubId && row.place.siteType === 'FUEL_PUMP'
      ? {
          id: row.place.id || row.place.hubId.split(':')[1],
          hubId: row.place.hubId,
          name: row.place.name || null,
          siteType: row.place.siteType,
        }
      : null;
  const stationName = slip?.stationName?.trim() || null;
  const location = place?.name || stationName || null;
  const coords =
    num(sensor?.lat) != null && num(sensor?.lng) != null
      ? { lat: num(sensor.lat), lng: num(sensor.lng) }
      : slip?.locationGeo?.coordinates?.length === 2
        ? { lat: slip.locationGeo.coordinates[1], lng: slip.locationGeo.coordinates[0] }
        : null;
  const odometer = num(slip?.odometerReading) ?? num(sensor?.odometer) ?? null;

  return {
    id: row.id,
    vehicleNo: row.vehicleNumber || null,
    vehicleId: row.vehicleId || null,
    model: row.vehicleModel || null,
    at: row.at || null,
    status: row.verificationStatus || null,
    result: refuelResult(row.verificationStatus, sensor?.billVarianceL),
    litres: num(row.litres),
    slipLitres: num(slip?.litres),
    acceptedBy: slip?.acceptedBy || null,
    channel: slip?.channel || null,
    // Corrected figure (null for a glitch); rawLitres is how far the gauge rose.
    sensorLitres: num(sensor?.litres),
    rawLitres: num(sensor?.rawLitres),
    bandL: num(sensor?.bandL),
    correction: sensor?.correction || null,
    gainBills: num(sensor?.gainBills),
    billVarianceL: num(sensor?.billVarianceL),
    billToleranceL: num(sensor?.billToleranceL),
    location,
    billLocation: slipLocation,
    stationName,
    pumpNameSource: place?.name ? 'SAVED' : stationName ? 'BILL' : null,
    coords,
    place,
    rate: effectiveRate(slip),
    totalAmount:
      num(slip?.totalAmount) ??
      (num(slip?.litres) && num(slip?.rate) ? num(slip.litres) * num(slip.rate) : null),
    odometer,
    odometerSource:
      odometer != null
        ? slip?.odometerSource || (sensor?.odometer != null ? 'FLEETEDGE' : null)
        : null,
    fuelType: slip?.fuelType || (sensor ? 'DIESEL' : null),
    raw: row,
  };
}

const fillKey = (registration, at) =>
  registration && at && Number.isFinite(Date.parse(at))
    ? `${registration.trim().toUpperCase()}|${Date.parse(at)}`
    : null;

export function addRefuelEstimates(rows, fills) {
  const byEvent = new Map();
  for (const fill of fills || []) {
    const key = fillKey(fill.registrationNumber, fill.refuelTime);
    if (!key) continue;
    // The Digest has no fill ID. Skip ambiguous matches and anything linked to a bill.
    const amount = num(fill.amountInr);
    const litres = num(fill.litres);
    const rate = amount > 0 && litres > 0 ? Math.round((amount / litres) * 100) / 100 : null;
    byEvent.set(key, byEvent.has(key) || fill.tankVerified !== null ? null : rate);
  }

  return rows.map((row) => {
    if (row.result !== 'BILL_MISSING' || row.fuelType !== 'DIESEL' || !(row.sensorLitres > 0)) {
      return row;
    }
    const rate = byEvent.get(fillKey(row.vehicleNo, row.at));
    return rate > 0
      ? { ...row, estimate: { rate, amount: Math.round(row.sensorLitres * rate * 100) / 100 } }
      : row;
  });
}

/** Same fill as the drawer sees it, from either tab's row. */
export function drawerFromLiveRow(row) {
  const { raw } = row;
  const slip = raw.slip || null;
  const sensor = raw.sensor || null;
  return {
    title: row.vehicleNo,
    subtitle: row.model,
    result: row.result,
    explanation: fillExplanation(row),
    bill: slip
      ? {
          id: slip.id || null,
          litres: num(slip.litres),
          amount: num(slip.totalAmount),
          rate: row.rate,
          at: raw.at,
          location: row.location,
          fuelType: slip.fuelType || null,
          fillingType: slip.fillingType || null,
          driverName: slip.driverName || null,
          odometer: row.odometer,
          odometerSource: row.odometerSource,
          channel: slip.submissionChannel || null,
          documentId: slip.documentId || null,
          rawRate: num(slip.rate),
          rawLocation: slipLocationOf(slip),
        }
      : null,
    sensor: sensor
      ? {
          litres: num(sensor.litres),
          rawLitres: num(sensor.rawLitres),
          correction: sensor.correction || null,
          gainBills: num(sensor.gainBills),
          bandL: num(sensor.bandL),
          at: sensor.at || null,
          pumpName: sensor.fuelPumpName || null,
          lat: num(sensor.lat),
          lng: num(sensor.lng),
          confirmationStatus: sensor.confirmationStatus || null,
        }
      : null,
    estimate: row.estimate || null,
    // As sent: corrected sensor litres − billed (+ ⇒ the tank rose more).
    varianceL: num(sensor?.billVarianceL),
    variancePct: null,
    billCheck:
      slip && sensor
        ? {
            toleranceL: num(sensor.billToleranceL),
            comparable: sensor.billComparable !== false,
            flagged: Boolean(sensor.billFlag),
            v1VarianceL: num(sensor.v1BillVarianceL),
            v1Flagged: sensor.v1BillFlag == null ? null : Boolean(sensor.v1BillFlag),
          }
        : null,
  };
}

function slipLocationOf(slip) {
  return slip?.location && String(slip.location).trim() !== '-'
    ? String(slip.location).trim()
    : null;
}

export function drawerFromReconciliationRow(r) {
  return {
    title: r.vehicleNumber || null,
    subtitle: r.model || null,
    result: RECONCILIATION_RESULT[r.status] || null,
    explanation: reconciliationExplanation(r),
    bill: {
      litres: num(r.billLitres),
      amount: num(r.totalAmount),
      rate: { value: null, provenance: null },
      at: r.billDate || null,
      location: r.fuelPumpName || null,
      fuelType: 'DIESEL',
      fillingType: null,
      driverName: null,
      odometer: null,
      odometerSource: null,
      channel: null,
      documentId: null,
    },
    sensor: {
      litres: num(r.telemetryLitres),
      rawLitres: num(r.rawLitres),
      correction: r.correction || null,
      gainBills: num(r.gainBills),
      bandL: num(r.bandL),
      at: r.sensorAt || null,
      pumpName: null,
      lat: null,
      lng: null,
      confirmationStatus: r.confirmationStatus || null,
    },
    varianceL: num(r.varianceL),
    variancePct: num(r.variancePct),
    billCheck: {
      toleranceL: num(r.billToleranceL),
      comparable: r.billComparable !== false,
      flagged: r.billFlag == null ? null : Boolean(r.billFlag),
      v1VarianceL: num(r.v1VarianceL),
      v1Flagged: r.v1Flagged == null ? null : Boolean(r.v1Flagged),
    },
  };
}
