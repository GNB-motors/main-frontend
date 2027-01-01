/**
 * What the idling figures cover: the key-on time that is in no total, and which
 * trucks can be measured. Sent by GET /api/idling-console/period and inside the
 * morning brief. Newer servers only, so every field may be missing.
 */
import { z } from 'zod';
import { str, num, ref } from './primitives.js';

/** One truck's key-on time while standing: an upper bound, never in a total. */
const keyOnTruckSchema = z
  .object({
    vehicleId: ref,
    registrationNumber: str,
    hours: num,
    rupees: num,
    unpricedHours: num,
    longStops: num,
    longHours: num,
    longRupees: num,
    shortStops: num,
    shortHours: num,
    shortRupees: num,
  })
  .passthrough();

export const keyOnSchema = z
  .object({
    trucks: z.array(keyOnTruckSchema).nullish(),
    truckCount: num,
    hours: num,
    rupees: num,
    unpricedHours: num,
    longStops: num,
    longHours: num,
    shortStops: num,
    shortHours: num,
  })
  .passthrough();

/** How the idling of the trucks is measured; every truck is in one of the groups. */
export const idleMeasuredSchema = z
  .object({
    trucks: num,
    engineTrucks: num,
    keyOnTrucks: num,
    notMeasured: z
      .array(z.object({ registrationNumber: str, reason: str }).passthrough())
      .nullish(),
    signalsNotWorking: z
      .array(
        z.object({ registrationNumber: str, signals: z.array(z.string()).nullish() }).passthrough(),
      )
      .nullish(),
  })
  .passthrough();

const spotSchema = z
  .object({
    id: z.string(),
    hours: num,
    allIdleHours: num,
    ignitionHours: num,
    potentialRupees: num,
    unverifiedHours: num,
    excessRupees: num,
    trucks: z.array(z.string()),
  })
  .passthrough();

export const idlingPeriodSchema = z
  .object({
    data: z.array(z.object({}).passthrough()),
    spots: z.array(spotSchema),
    totals: z.object({ hours: num, ignitionHours: num, unverifiedHours: num }).passthrough(),
    keyOn: keyOnSchema.nullish(),
    measured: idleMeasuredSchema.nullish(),
    meta: z.object({ idleThresholdMin: num }).passthrough().nullish(),
  })
  .passthrough();
