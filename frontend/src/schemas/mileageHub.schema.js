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
        .object({ id: str, litres: money, totalAmount: money, rate: money, location: str })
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
      totalSpendInr: num,
    })
    .passthrough()
    .nullish(),
);

/**
 * GET /api/mileage/model-comparison
 *
 * A row is (model, duty group), and every ratio now lives in `bill.kmPerL` /
 * `ecu.kmPerL`, both rolled from summed parts, with the coverage behind them
 * required rather than optional. Nothing on this page compares one duty to
 * another.
 *
 * `avgMileage` is still ACCEPTED and still required on each row and truck, even
 * though nothing here reads it. It is the pre-duty-rewrite field name, the
 * `pages/Mileage` page reads nothing else, and the two deploys are not atomic —
 * so the backend keeps emitting it and this schema keeps accepting it. It is the
 * same number as `bill.kmPerL` / `vehicles[].kmPerL`, never a second
 * measurement. Drop both sides together, not one.
 */
export const modelComparisonSchema = list(
  z
    .object({
      key: str,
      modelKey: str,
      model: str,
      dutyGroup: str,
      bill: z.object({ kmPerL: num.nullish(), km: num, litres: num, cycles: num }).passthrough(),
      ecu: z.object({ kmPerL: num.nullish(), km: num, litres: num, tiles: num }).passthrough(),
      billEcuGapPct: num.nullish(),
      expected: z
        .object({
          dutyPoolKmPerL: num.nullish(),
          catalogKmPerL: num.nullish(),
          derivedKmPerL: num.nullish(),
        })
        .passthrough()
        .nullish(),
      sample: z
        .object({
          trucks: num,
          trucksMeasured: num,
          cycles: num,
          observedDays: num,
          windowDays: num.nullish(),
          coveragePct: num.nullish(),
        })
        .passthrough(),
      tolerancePct: num.nullish(),
      comparable: z.boolean(),
      compareNote: str.nullish(),
      rank: num.nullish(),
      vehicles: z
        .array(
          z
            .object({
              vehicleId: str,
              vehicleNumber: str,
              kmPerL: num.nullish(),
              ecuKmPerL: num.nullish(),
              ecuBillBiasPct: num.nullish(),
              cycles: num,
              observedDays: num,
            })
            .passthrough(),
        )
        .nullish(),
    })
    .passthrough(),
  z
    .object({
      excludedCycleCount: num,
      windowDays: num.nullish(),
      duty: z
        .object({
          cutKmPerCycle: num.nullish(),
          groups: z.array(z.object({ id: str, models: num, trucks: num }).passthrough()).nullish(),
        })
        .passthrough()
        .nullish(),
      modelsWithoutName: z.array(z.object({ vehicleId: str }).passthrough()).nullish(),
    })
    .passthrough()
    .nullish(),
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
