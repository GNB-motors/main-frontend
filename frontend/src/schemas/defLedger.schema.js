import { z } from 'zod';

const source = z.enum(['FLEETEDGE', 'IALERT', 'WHEELSEYE']);

export const DefLedgerSchema = z
  .object({
    sources: z.array(z.object({ value: source, label: z.string() })).default([]),
    vehicles: z
      .array(
        z
          .object({
            registrationNumber: z.string(),
            source: source.nullable().optional(),
          })
          .passthrough(),
      )
      .default([]),
    totals: z.object({}).passthrough(),
    claimsTracked: z.boolean(),
  })
  .passthrough();
