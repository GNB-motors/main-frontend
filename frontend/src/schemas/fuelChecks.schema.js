/**
 * Zod validation for the Fuel checks page: the list of drops, the places to
 * watch and one case with its tank levels. Permissive by design (primitives.js).
 */
import { z } from 'zod';
import { num, str } from './primitives.js';

const checkRowSchema = z
  .object({
    id: z.string(),
    source: str,
    caseId: str,
    result: z.string(),
    registrationNumber: str,
    at: str,
    until: str,
    place: str,
    beforeL: num,
    afterL: num,
    litres: num,
    inr: num,
    gaugeDoubt: z.boolean().nullish(),
    canAnswer: z.boolean().nullish(),
    answer: z.object({ value: z.string(), at: str }).passthrough().nullish(),
    trip: z.object({ id: str }).passthrough().nullish(),
    day: z
      .object({
        openL: num,
        closeL: num,
        billedL: num,
        burnedL: num,
        missingL: num,
        zeroReading: z.boolean().nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export const fuelChecksSchema = z
  .object({
    coverage: z
      .object({
        trucks: num,
        checked: num,
        unchecked: z
          .array(
            z
              .object({
                reason: z.string(),
                count: num,
                trucks: z
                  .array(z.object({ registrationNumber: str, lastAt: str }).passthrough())
                  .nullish(),
              })
              .passthrough(),
          )
          .nullish(),
      })
      .passthrough()
      .nullish(),
    totals: z
      .object({
        likelyLoss: num,
        litres: num,
        inr: num,
        shortDays: num,
        shortLitres: num,
        gaugeTrucks: num,
        toAnswer: num,
      })
      .passthrough()
      .nullish(),
    counts: z.record(z.string(), z.number()).nullish(),
    items: z.array(checkRowSchema),
    total: num,
    page: num,
    limit: num,
    truncated: z.boolean().nullish(),
  })
  .passthrough();

export const watchPlacesSchema = z
  .object({
    learnedOverDays: num,
    items: z.array(
      z
        .object({
          id: z.string(),
          name: str,
          radiusM: num,
          source: str,
          drops: num,
          litres: num,
          trucks: z.array(z.string()).nullish(),
          lastAt: str,
          learnedCount: num,
          learnedLastAt: str,
        })
        .passthrough(),
    ),
  })
  .passthrough();

export const fuelCaseSchema = z
  .object({
    _id: z.string(),
    check: checkRowSchema.nullish(),
    levels: z
      .array(z.object({ at: z.string(), levelL: z.number(), engineOn: z.boolean().nullish() }))
      .nullish(),
  })
  .passthrough();
