/**
 * GET /api/vehicle-profile/fleet/odometer-variance — trucks whose odometer ran
 * further than the road explains over a period. Every km on a row is summed over
 * the same windows, so odometerKm − expectedOdoKm = calibrationGapKm and
 * calibrationGapKm − siteAllowanceKm − gpsGapKm = unexplainedKm.
 */
import { z } from 'zod';

const km = z.number().nullable();

export const OdometerVarianceRowSchema = z
  .object({
    registrationNumber: z.string(),
    windows: z.number(),
    unexplainedWindows: z.number(),
    windowsWithoutExplanation: z.number(),
    odometerKm: km,
    groundKm: km,
    expectedOdoKm: km,
    calibrationGapKm: km,
    siteAllowanceKm: km,
    gpsGapKm: km,
    unexplainedKm: km,
    coveredFrom: z.string().nullable(),
    coveredTo: z.string().nullable(),
  })
  .passthrough();

export const OdometerVarianceSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    vehiclesInScope: z.number(),
    vehiclesWithWindows: z.number(),
    truncated: z.boolean(),
    rows: z.array(OdometerVarianceRowSchema),
    // A row is listed only above both limits. Older servers send neither field.
    limits: z.object({ sharePct: z.number(), km: z.number() }).passthrough().nullish(),
    // Trucks whose meter stands still while they drive; null when not checked.
    metersNotWorking: z.array(z.string()).nullish(),
  })
  .passthrough();
