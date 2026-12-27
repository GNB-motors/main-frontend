/** GET /api/fleet-coverage — one row per truck, over every GPS provider. */
import { z } from 'zod';

const CoverageTruckSchema = z
  .object({
    registrationNumber: z.string().nullish(),
    vin: z.string().nullish(),
    vehicleId: z.string().nullish(),
    model: z.string().nullish(),
    manufacturer: z.string().nullish(),
    status: z.string().nullish(),
    inFleet: z.boolean().nullish(),
    providers: z
      .object({
        fleetEdge: z.boolean().nullish(),
        ialert: z.boolean().nullish(),
        wheelseye: z.boolean().nullish(),
      })
      .passthrough()
      .nullish(),
    lastSignalAt: z.string().nullish(),
    reporting: z.boolean().nullish(),
  })
  .passthrough();

export const FleetCoverageSchema = z
  .object({
    summary: z
      .object({
        inFleetMaster: z.number().nullish(),
        reportingNow: z.number().nullish(),
        notInFleet: z.number().nullish(),
        inFleetNoGps: z.number().nullish(),
        onGps: z.number().nullish(),
        onGpsInFleet: z.number().nullish(),
        coveragePct: z.number().nullish(),
      })
      .passthrough()
      .nullish(),
    trucks: z.array(CoverageTruckSchema).nullish(),
  })
  .passthrough();
