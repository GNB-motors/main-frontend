/**
 * Zod validation for the Daily Digest's morning brief
 * (GET /api/owner-value/morning-brief).
 * Permissive by design (see schemas/primitives.js): known fields are typed,
 * every optional field also accepts null, and unknown fields pass through so a
 * new backend section never turns a healthy response into a failed request.
 */
import { z } from 'zod';
import { str, num, ref } from './primitives.js';

/** One truck's key-on time while standing: an upper bound, never in a total. */
export const keyOnTruckSchema = z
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

const briefVehicleSchema = z
  .object({
    vehicleId: ref,
    registrationNumber: str,
    rupees: num,
    durationMin: num,
    excessL: num,
    normalL: num,
    // Its last 7 days next to its own usual range.
    week: z
      .object({ usedL: num, normalL: num, excessL: num, overPct: num, usualMaxPct: num })
      .passthrough()
      .nullish(),
    partial: z.boolean().nullish(),
  })
  .passthrough();

const briefSectionSchema = z
  .object({
    key: str,
    label: str,
    // 'ok' | 'partial' | 'empty' | 'unavailable' — kept as a plain string so a new status value never
    // throws on an otherwise-healthy brief.
    status: str,
    rupees: num,
    suggestedAction: str,
    partial: z.boolean().nullish(),
    coverageNote: str,
    vehicles: z.array(briefVehicleSchema).nullish(),
    // Newer servers: what was checked, so ₹0 and "not checked" are two answers.
    keyOn: keyOnSchema.nullish(),
    measured: idleMeasuredSchema.nullish(),
    compared: z
      .object({ trucks: num, compared: num, aboveRange: num, windowDays: num })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export const morningBriefSchema = z
  .object({
    date: str,
    totalRupees: num,
    partial: z.boolean().nullish(),
    coverageNote: str,
    sections: z.array(briefSectionSchema).nullish(),
    disclaimer: str,
  })
  .passthrough();
