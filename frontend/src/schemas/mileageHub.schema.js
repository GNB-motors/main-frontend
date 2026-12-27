/**
 * Zod validation for the Diesel & Mileage hub (/mileage) reads. Each schema
 * covers the response body the hub uses. Permissive by design (see
 * schemas/primitives.js): known fields typed, unknown fields pass through.
 */
import { z } from 'zod';
import { str, num, money, ref, listMeta } from './primitives.js';

const list = (row, meta = listMeta) =>
  z.object({ data: z.array(row).nullish(), meta }).passthrough();

/** GET /api/fuel-logs/unified */
export const unifiedFeedSchema = list(
  z
    .object({
      id: str,
      verificationStatus: str,
      vehicleNumber: str,
      vehicleModel: str,
      at: str,
      litres: num,
      slip: z
        .object({
          id: str,
          litres: money,
          totalAmount: money,
          rate: money,
          location: str,
          stationName: str,
        })
        .passthrough()
        .nullish(),
      sensor: z
        .object({ litres: num, rawLitres: num, bandL: num, billVarianceL: num, lat: num, lng: num })
        .passthrough()
        .nullish(),
    })
    .passthrough(),
  z
    .object({
      total: num,
      totalPages: num,
      verified: num,
      flagged: num,
      unverified: num,
      slipOnly: num,
      sensorGlitch: num,
      unassessed: num,
      totalLitres: num,
      truncated: z.boolean().nullish(),
      totalSpendInr: num,
    })
    .passthrough()
    .nullish(),
);

/** GET /api/mileage/model-comparison */
export const modelComparisonSchema = list(
  z
    .object({
      model: str,
      avgMileage: num,
      totalDistanceKm: num,
      totalFuelL: num,
      vehicleCount: num,
      vehicles: z
        .array(
          z
            .object({ vehicleId: str, vehicleNumber: str, avgMileage: num, recordCount: num })
            .passthrough(),
        )
        .nullish(),
    })
    .passthrough(),
  z.object({ excludedCycleCount: num }).passthrough().nullish(),
);

/** GET /api/mileage/intervals */
export const intervalsSchema = list(
  z
    .object({
      _id: str,
      vehicleId: ref,
      startDate: str,
      endDate: str,
      distanceKm: num,
      fuelConsumedLiters: num,
      mileageKmPerL: num,
      fuelCost: num,
    })
    .passthrough(),
);

/** GET /api/reports/fuel-cycles (rows under `data`) */
export const fuelCyclesSchema = z
  .object({
    data: z
      .object({ rows: z.array(z.object({ registrationNumber: str }).passthrough()).nullish() })
      .passthrough()
      .nullish(),
  })
  .passthrough();

/** GET /api/reports/fuel-cycles/:id/trips (one cycle's drill-down) */
export const fuelCycleTripsSchema = z
  .object({
    data: z
      .object({
        summary: z
          .object({ count: num, ladenKm: num, otherKm: num, cycleKm: num, cycleKmBasis: str })
          .passthrough()
          .nullish(),
        trips: z
          .array(
            z
              .object({
                kind: z.enum(['AUTO', 'ERP']),
                id: str,
                status: str,
                erpTripNumber: str,
                pickupName: str,
                dropName: str,
                startAt: str,
                endAt: str,
                odoStart: num,
                odoEnd: num,
                inCycleKm: num,
                share: num,
                partial: z.boolean().nullish(),
                basis: str,
                flags: z.array(z.string()).nullish(),
              })
              .passthrough(),
          )
          .nullish(),
        cycle: z.object({ intervalId: str }).passthrough().nullish(),
        slips: z
          .array(
            z
              .object({
                id: str,
                role: z.enum(['FULL_TANK_START', 'PARTIAL', 'FULL_TANK_END']),
                refuelTime: str,
                station: str,
                odometer: num,
                litres: num,
                rate: num,
                amount: num,
              })
              .passthrough(),
          )
          .nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

/** GET /api/fuel-comparison/records (rows under `data.records`) */
export const billVsTankSchema = z
  .object({
    data: z
      .object({
        records: z
          .array(
            z
              .object({
                _id: str,
                vehicleNumber: str,
                billLitres: num,
                telemetryLitres: num,
                varianceL: num,
                rawLitres: num,
                billToleranceL: num,
                billComparable: z.boolean().nullish(),
                status: str,
              })
              .passthrough(),
          )
          .nullish(),
      })
      .passthrough()
      .nullish(),
    meta: listMeta,
  })
  .passthrough();

/** GET /api/fuel-model/expected */
export const expectedFuelSchema = z
  .object({
    windows: z
      .array(
        z
          .object({ windowFrom: str, distanceKm: num, actualL: num, expectedL: num, source: str })
          .passthrough(),
      )
      .nullish(),
    summary: z.object({}).passthrough().nullish(),
  })
  .passthrough();

/** GET /api/fleet-view/mileage/telematics */
const telematicsTruck = z
  .object({
    registrationNumber: str,
    manufacturer: str.nullish(),
    model: str.nullish(),
    modelFamily: str.nullish(),
    distanceKm: num.nullish(),
    distanceSource: str.nullish(),
    gpsDistanceKm: num.nullish(),
    silentKm: num.nullish(),
    emptyDays: num.nullish(),
    odometerFrozenDays: num.nullish(),
    odometerKm: num.nullish(),
    odometerSource: str.nullish(),
    gpsKm: num.nullish(),
    fuelL: num.nullish(),
    fuelSource: str.nullish(),
    fuelPending: z.boolean().nullish(),
    fuelMissingDays: num.nullish(),
    fuelPartialDays: num.nullish(),
    signals: z.record(z.string(), str).nullish(),
    defConsumedL: num.nullish(),
    defToFuelRatioPct: num.nullish(),
    defMatchedFuelL: num.nullish(),
    defCoverage: z.enum(['COMPLETE', 'PARTIAL', 'MISSING']).nullish(),
    defCoverageHours: num.nullish(),
    defExpectedHours: num.nullish(),
    defPending: z.boolean().nullish(),
    defReported: z.boolean().nullish(),
    defBand: z.object({ min: num, max: num }).passthrough().nullish(),
    kmPerL: num.nullish(),
    gpsKmPerL: num.nullish(),
    loadedKm: num.nullish(),
    emptyKm: num.nullish(),
    otherKm: num.nullish(),
    loadSplitPartial: z.boolean().nullish(),
    currentLoad: z
      .object({ state: str.nullish(), since: str.nullish(), place: str.nullish() })
      .passthrough()
      .nullish(),
    hasData: z.boolean().nullish(),
    lastSeenAt: str.nullish(),
  })
  .passthrough();
export const telematicsMileagePayloadSchema = z
  .object({
    window: z.object({ from: str, to: str }).passthrough().nullish(),
    vehicles: z.array(telematicsTruck).nullish(),
  })
  .passthrough();
export const telematicsMileageSchema = z
  .object({ data: telematicsMileagePayloadSchema.nullish() })
  .passthrough();

/** GET /api/fleet-view/mileage/telematics/days */
const telematicsDay = z
  .object({
    date: str,
    hasData: z.boolean().nullish(),
    reason: str.nullish(),
    otherTrucks: num.nullish(),
    distanceKm: num.nullish(),
    distanceSource: str.nullish(),
    odometerFrozen: z.boolean().nullish(),
    gpsKm: num.nullish(),
    silentKm: num.nullish(),
    silentFrom: str.nullish(),
    silentSource: str.nullish(),
    fuelL: num.nullish(),
    fuelState: str.nullish(),
    kmPerL: num.nullish(),
    gpsKmPerL: num.nullish(),
  })
  .passthrough();
export const telematicsDaysSchema = z
  .object({
    data: z
      .object({
        window: z.object({ from: str, to: str }).passthrough().nullish(),
        total: telematicsTruck.nullish(),
        days: z.array(telematicsDay).nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();
