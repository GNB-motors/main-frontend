/**
 * Zod validation for GET /api/livetracking/positions records (documented in
 * main-backend liveTracking.routes.js). Permissive: unknown fields pass
 * through and every optional field also accepts null.
 */
import { z } from 'zod';
import { str, num } from './primitives.js';

const bool = z.boolean().nullish();

export const livePositionSchema = z
  .object({
    registrationNumber: z.string(),
    vin: str,
    state: str,
    eventDateTime: str,
    latitude: num,
    longitude: num,
    speed: num,
    courseDegrees: num,
    ignition: bool,
    odometer: num,
    primaryFuelLevel: num,
    fuelLevelUnit: str,
    defLevel: num,
    defLevelUnit: str,
    status: str,
    isStale: bool,
    pulledAt: str,
    // Per signal: OK | LATE | NOT_BELIEVED | NEVER_SENT (utils/vehicleSignals.js).
    signals: z.record(z.string(), z.string()).nullish(),
    // A truck with two GPS boxes: which one this row comes from.
    gpsBox: z
      .object({ used: str, notUsed: z.array(z.string()).nullish() })
      .passthrough()
      .nullish(),
    // Today's figures of the truck, counted by the server; null = not known.
    cardActivity: z
      .object({
        sinceAt: str,
        atLeast: bool,
        speedKmh: num,
        today: z
          .object({
            dayStart: str,
            distanceKm: num,
            movingMin: num,
            stoppedMin: num,
            idlingMin: num,
            engineOnMin: num,
          })
          .passthrough()
          .nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export const livePositionListSchema = z.array(livePositionSchema);
