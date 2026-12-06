/**
 * Zod validation for the GST position answer (build plan I-5, lane B5).
 * Permissive by design (see schemas/primitives.js): every field the backend
 * may omit is optional, and the normalisers in GstPositionService keep their
 * own defaults.
 */
import { z } from 'zod';
import { str, money } from './primitives.js';

/** A moment in time: an ISO string, a timestamp, or nothing. */
const when = z.union([z.string(), z.number()]).nullish();

const gstOutputSchema = z
  .object({
    gst: money,
    taxable: money,
    bills: money,
  })
  .passthrough()
  .nullish();

const gstCreditSchema = z
  .object({
    eligible: money,
    ineligible: money,
    bills: money,
  })
  .passthrough()
  .nullish();

const gstWhatIfSchema = z
  .object({
    yourGstAt5: money,
    creditLost: money,
    netDifference: money,
    why: str,
  })
  .passthrough()
  .nullish();

const gstUntaxedSchema = z
  .object({
    count: money,
    before: when,
  })
  .passthrough()
  .nullish();

/** The live position of one month, as the server sends it. */
export const gstPositionSchema = z
  .object({
    month: str,
    fy: str,
    option: str,
    output: gstOutputSchema,
    credit: gstCreditSchema,
    carriedIn: money,
    cashToPay: money,
    carriedOut: money,
    keepPer100: money,
    whatIf5: gstWhatIfSchema,
    dueDate: when,
    untaxedBills: gstUntaxedSchema,
    notes: z.array(z.union([z.string(), z.number()])).nullish(),
    asOf: when,
  })
  .passthrough();
