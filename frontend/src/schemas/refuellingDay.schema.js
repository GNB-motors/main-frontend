/**
 * GET /api/owner-value/refuelling-day — every refill and fuel bill of one IST
 * day with its bill-match classification (the unified fuel feed's).
 */
import { z } from 'zod';

const num = z.number().nullable();

export const RefuelStatusSchema = z.enum([
  'VERIFIED',
  'FLAGGED',
  'UNASSESSED',
  'UNVERIFIED',
  'SLIP_ONLY',
  'SENSOR_GLITCH',
]);

export const RefuelRowSchema = z
  .object({
    id: z.string(),
    vehicleNumber: z.string().nullable(),
    vehicleId: z.string().nullable().optional(),
    at: z.string(),
    status: RefuelStatusSchema,
    counted: z.boolean(),
    litres: num,
    billedLitres: num,
    sensorLitres: num,
    differenceL: num,
    amountInr: num,
    amountSource: z.enum(['BILL', 'ESTIMATE']).nullable(),
    rate: num,
    station: z.string().nullable(),
    confirmation: z.string().nullable(),
  })
  .passthrough();

export const RefuellingDaySchema = z
  .object({
    day: z.string(),
    refuels: z.number(),
    litres: z.number(),
    spendInr: z.number(),
    billedInr: z.number(),
    estimatedInr: z.number(),
    unpriced: z.number(),
    counts: z.object({
      verified: z.number(),
      flagged: z.number(),
      unassessed: z.number(),
      unverified: z.number(),
      slipOnly: z.number(),
      sensorGlitch: z.number(),
    }),
    rows: z.array(RefuelRowSchema),
    truncated: z.boolean(),
  })
  .passthrough();
