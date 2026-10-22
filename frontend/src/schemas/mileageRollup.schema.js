/**
 * Zod schema for GET /api/mileage-rollup — the one fleet-mileage rollup.
 * Permissive like the other response schemas (see primitives.js): known fields
 * typed, nulls accepted, unknown fields passed through.
 *
 * `kmPerLitre` is the HEADLINE: Σ km ÷ Σ litres over completed fill-to-full
 * cycles. The top-level `fleet` / `vehicles` / `learned` blocks are the
 * DEPRECATED km/day shape, kept because the deployed page reads them and the two
 * apps deploy separately. They are typed here so nothing silently changes shape,
 * but no new screen should be built on them.
 *
 * `bill` and `ecu` are deliberately separate objects with no combined field. If
 * the API ever grows one, this schema is the place it will show up first.
 */
import { z } from 'zod';
import { str, num } from './primitives.js';

/** Additive parts behind a ratio. Never the ratio itself. */
const parts = z
  .object({
    km: num,
    litres: num,
    cycles: num,
    basis: str,
  })
  .passthrough();

/** ONE truck's km/L: the ratio plus the weight behind it. */
export const truckKmPerLSchema = z
  .object({
    registrationNumber: z.string(),
    model: str,
    dutyGroup: num,
    cycles: num,
    km: num,
    litres: num,
    kmPerL: num,
    ecuKmPerL: num,
    ecuUncovered: z
      .object({ cycles: num, km: num, litres: num })
      .nullish()
      .default({ cycles: 0, km: 0, litres: 0 }),
    expectedKmPerL: num,
    expectedBasis: str,
    medianCycleKm: num,
    published: z.boolean().nullish().default(false),
    // Why no km/L is published, in words. Never a silent null.
    withheldReason: str,
    rank: num,
    variancePct: num,
    basis: str,
    windowFrom: str,
    windowTo: str,
  })
  .passthrough();

/** ONE duty group's km/L, with its own km and litres. */
export const dutyGroupSchema = z
  .object({
    group: num,
    label: z.string(),
    vehicles: num,
    vehiclesCounted: num,
    cycles: num,
    km: num,
    litres: num,
    kmPerL: num,
    ranked: z.boolean().nullish().default(false),
    excludeNote: str,
    excludedTrucks: z.array(z.object({ registrationNumber: z.string(), reason: str })).default([]),
  })
  .passthrough();

/** One duty group's learned evidence bar. Learned per group, never a constant. */
const learnedGroup = z
  .object({
    minCycles: num,
    minKm: num,
    minLitres: num,
    trucks: num,
    source: z.enum(['STORED', 'NONE']).nullish(),
  })
  .passthrough();

/** The `kmPerLitre` block — the current, headline measurement. */
export const kmPerLitreSchema = z
  .object({
    basis: z.string(),
    window: z.object({ from: str, to: str }).passthrough().default({ from: null, to: null }),
    fleet: parts
      .extend({ vehicles: num, vehiclesPublished: num, kmPerL: num })
      .passthrough(),
    ecu: parts
      .extend({ source: z.string(), from: str, to: str, kmPerL: num })
      .passthrough(),
    gap: z
      .object({ kmPerL: num, pctOfEcu: num, over: str })
      .nullish()
      .default(null),
    // What the ECU side did NOT cover. Reported apart, never inside `gap`.
    ecuUncovered: z
      .object({ km: num, litres: num, note: str })
      .passthrough()
      .default({ km: 0, litres: 0, note: '' }),
    duty: z
      .object({
        basis: z.string(),
        cutKmPerCycle: num,
        trucksDescribed: num,
      })
      .passthrough(),
    groups: z.array(dutyGroupSchema).default([]),
    ranking: z.array(truckKmPerLSchema).default([]),
    byRegistration: z.array(truckKmPerLSchema).default([]),
    withheld: z.array(truckKmPerLSchema).default([]),
    learned: z
      .object({
        basis: z.string(),
        groups: z.record(learnedGroup).default({}),
        learnedAt: str,
        source: z.enum(['STORED', 'NONE']).nullish(),
      })
      .passthrough()
      .default({}),
  })
  .passthrough();

/** ── DEPRECATED km/day shape, frozen because the deployed page reads it ───────── */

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

const legacyVehicle = z
  .object({
    registrationNumber: z.string(),
    ours: source,
    truth: source,
    gap: z
      .object({ kmPerDay: num, pctOfTruth: num })
      .nullish()
      .default(null),
    only: z.enum(['OURS', 'TRUTH']).nullish().default(null),
    // The km/L rides alongside on the same row.
    kmPerLitre: truckKmPerLSchema.nullish().default(null),
  })
  .passthrough();

const fleetSide = z
  .object({ source: str, km: num, coveredDays: num, kmPerDay: num })
  .passthrough();

/** The `data` of GET /mileage-rollup/{registrationNumber} — one vehicle or null. */
export const vehicleMileageSchema = legacyVehicle.nullable().default(null);

export const mileageRollupSchema = z
  .object({
    // What the headline is measured in. `KM_PER_LITRE`.
    unit: z.enum(['KM_PER_LITRE']).nullish(),
    kmPerLitre: kmPerLitreSchema.nullish().default(null),
    // DEPRECATED below this line.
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
    vehicles: z.array(legacyVehicle).default([]),
    computedAt: str,
  })
  .passthrough();