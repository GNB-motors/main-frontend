/**
 * Zod validation for the Trip Operations API (/api/ops/v1). Permissive by
 * design: the fields pages read are typed, unknown fields pass through, every
 * optional field also accepts null. A number that may be unknown is a
 * `measured` object, never a bare 0.
 */
import { z } from 'zod';
import { str, num, ref } from './primitives.js';

const id = z.string();

/** A number with its basis: ACTUAL, ESTIMATED, UNKNOWN (+ what is missing). */
export const measuredSchema = z
  .object({
    value: num,
    basis: str,
    source: str,
    missing: z.array(z.string()).nullish(),
  })
  .passthrough();

const tagRef = z.object({ tagId: str, path: str, label: str }).passthrough();

const qty = z
  .object({ qty: num, unit: str, unitRaw: str, source: str, at: str })
  .passthrough()
  .nullish();

const party = z.object({ partyId: ref, name: str, gstin: str }).passthrough().nullish();

export const tagSchema = z
  .object({
    _id: id,
    domain: z.string(),
    key: str,
    label: z.string(),
    parentId: str,
    path: z.string(),
    depth: num,
    system: z.boolean().nullish(),
    hidden: z.boolean().nullish(),
    rev: num,
  })
  .passthrough();

export const tagListSchema = z.object({ tags: z.array(tagSchema) }).passthrough();

export const loadSchema = z
  .object({
    _id: id,
    rev: num,
    status: str,
    vehicleId: ref,
    vehicleReg: str,
    vehicleRegRaw: str,
    vehicleNotInFleet: z.boolean().nullish(),
    trip: z
      .object({ autoTripKey: str, autoTripId: ref, linkedBy: str, confidence: num })
      .passthrough()
      .nullish(),
    candidates: z.array(z.object({ autoTripKey: str }).passthrough()).nullish(),
    material: z.object({ text: str, hsn: str, tag: tagRef.nullish() }).passthrough().nullish(),
    loaded: qty,
    delivered: qty,
    shortage: z
      .object({ shortage: num, gain: num, unit: str, reason: str })
      .passthrough()
      .nullish(),
    freight: measuredSchema.nullish(),
    tonnes: num,
    rate: z
      .object({ amount: num, unit: str, source: str, rateCardId: str, billOn: str })
      .passthrough()
      .nullish(),
    parties: z
      .object({ seller: party, buyer: party, freightPayer: party, broker: party })
      .passthrough()
      .nullish(),
    docs: z.array(z.object({ _id: id }).passthrough()).nullish(),
    ewbs: z.array(z.object({ _id: id, number: str }).passthrough()).nullish(),
    passes: z.array(z.object({ _id: id, kind: str }).passthrough()).nullish(),
    authorisations: z.array(z.object({ _id: id }).passthrough()).nullish(),
    gateEvents: z.array(z.object({ _id: id }).passthrough()).nullish(),
    pod: z.object({ receivedAt: str, deliveredQty: num }).passthrough().nullish(),
  })
  .passthrough();

export const tripLoadsSchema = z
  .object({
    trip: z
      .object({ key: str, requestedKey: str, superseded: z.boolean().nullish() })
      .passthrough()
      .nullish(),
    loads: z.array(loadSchema),
  })
  .passthrough();

export const loadResultSchema = z
  .object({ load: loadSchema.nullish(), warnings: z.array(z.unknown()).nullish() })
  .passthrough();

const page = (item) => z.object({ items: z.array(item), nextCursor: str }).passthrough();

export const loadPageSchema = page(loadSchema);

export const rateCardSchema = z
  .object({
    _id: id,
    partyId: ref,
    routeId: ref,
    material: str,
    rate: num,
    unit: str,
    billOn: str,
    effectiveFrom: str,
    effectiveTo: str,
    status: str,
  })
  .passthrough();
export const rateCardPageSchema = page(rateCardSchema);

export const ewbSchema = z
  .object({
    _id: id,
    ewbNumber: z.string(),
    ewbDate: str,
    validUpto: str,
    ewbStatus: str,
    transporterGstin: str,
    branch: z.object({ _id: str, name: str }).passthrough().nullish(),
    vehicleNumber: str,
    matchStatus: str,
    tripLoadId: str,
    matchedConsignmentId: str,
  })
  .passthrough();
export const ewbPageSchema = page(ewbSchema);

export const gstBranchSchema = z
  .object({
    _id: id,
    name: str,
    gstin: str,
    setup: z
      .object({ state: str, missing: z.array(z.string()).nullish() })
      .passthrough()
      .nullish(),
    sync: z
      .object({ status: str, lastAttemptAt: str, lastOkAt: str, lastError: str })
      .passthrough()
      .nullish(),
  })
  .passthrough();
export const gstBranchListSchema = z.object({ branches: z.array(gstBranchSchema) }).passthrough();

export const passRowSchema = z
  .object({
    loadId: str,
    tripKey: str,
    vehicleReg: str,
    pass: z.object({ _id: id, kind: str, passNumber: str, validUpto: str }).passthrough(),
    flags: z.array(z.string()).nullish(),
  })
  .passthrough();
export const passPageSchema = page(passRowSchema);

export const costSchema = z
  .object({
    _id: id,
    title: str,
    amount: num,
    expenseDate: str,
    tags: z.array(tagRef).nullish(),
    vehicle: z.object({ _id: str, registrationNumber: str }).passthrough().nullish(),
    autoTripKey: str,
    rev: num,
  })
  .passthrough();
export const costPageSchema = page(costSchema);

export const tripPnlSchema = z
  .object({
    revenue: measuredSchema.nullish(),
    totalCost: measuredSchema.nullish(),
    margin: measuredSchema.nullish(),
    perKm: measuredSchema.nullish(),
    costs: z
      .array(z.object({ tag: tagRef.nullish(), amount: measuredSchema.nullish() }).passthrough())
      .nullish(),
    asOf: str,
    degraded: z.array(z.object({ part: str, reason: str }).passthrough()).nullish(),
  })
  .passthrough();

export const episodeSchema = z
  .object({
    _id: id,
    vehicleId: ref,
    registrationNumber: str,
    startedAt: str,
    endedAt: str,
    currentStage: str,
    rev: num,
  })
  .passthrough();
export const downtimeListSchema = z
  .object({ items: z.array(episodeSchema), asOf: str })
  .passthrough();
export const downtimePageSchema = page(episodeSchema);
