/**
 * Zod schema for GET /api/mileage-rollup — the one fleet-mileage rollup.
 * Permissive like the other response schemas (see primitives.js): known fields
 * typed, nulls accepted, unknown fields passed through.
 *
 * `ours` and `truth` are deliberately separate objects with no combined field.
 * If the API ever grows one, this schema is the place it will show up first.
 */
import { z } from 'zod';
import { str, num } from './primitives.js';

/** One day's measured distance from one source. `kmPerDay: null` = withheld. */
const source = z
  .object({
    source: str,
    km: num,
    coveredDays: num,
    minCoveredDays: num,
    kmPerDay: num,
    basis: str,
    samples: num,
    from: str,
    to: str,
    providers: z.array(z.string()).default([]),
  })
  .passthrough();

const vehicle = z
  .object({
    registrationNumber: z.string(),
    ours: source,
    truth: source,
    gap: z
      .object({ kmPerDay: num, pctOfTruth: num })
      .nullish()
      .default(null),
    only: z.enum(['OURS', 'TRUTH']).nullish().default(null),
  })
  .passthrough();

const fleetSide = z
  .object({ source: str, km: num, coveredDays: num, kmPerDay: num })
  .passthrough();

/** The `data` of GET /mileage-rollup/{registrationNumber} — one vehicle or null. */
export const vehicleMileageSchema = vehicle.nullable().default(null);

export const mileageRollupSchema = z
  .object({
    window: z
      .object({ from: str, to: str, days: num })
      .passthrough()
      .default({ from: null, to: null, days: null }),
    learned: z
      .object({
        ours: num,
        truth: num,
        source: z.enum(['STORED', 'DERIVED']).nullish(),
        learnedAt: str,
      })
      .passthrough()
      .default({}),
    fleet: z
      .object({
        vehicles: num,
        vehiclesWithOurs: num,
        vehiclesWithTruth: num,
        ours: fleetSide,
        truth: fleetSide,
        gap: z
          .object({ kmPerDay: num, pctOfTruth: num })
          .nullish()
          .default(null),
      })
      .passthrough(),
    vehicles: z.array(vehicle).default([]),
    computedAt: str,
  })
  .passthrough();