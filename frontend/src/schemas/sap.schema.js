import { z } from 'zod';
import { str, num } from './primitives';
export const sapComparisonSchema = z
  .object({ actualKm: num, sapKm: num, deltaKm: num, deltaPct: num, verdict: str })
  .passthrough();
export const tripSapSchema = z
  .object({
    status: str,
    sapKm: num,
    values: z.array(num).nullish(),
    multipleSap: z.boolean().nullish(),
    source: str,
    fromLabel: str,
    toLabel: str,
    tolerancePct: num,
    computedAt: str,
    oneWay: sapComparisonSchema.nullish(),
    roundTrip: sapComparisonSchema.nullish(),
  })
  .passthrough();

export const sapSettingsSchema = z
  .object({
    tolerancePct: num,
    multiValuePolicy: str,
    minKmForVerdict: num,
  })
  .passthrough();

export const sapRouteKmSchema = z
  .object({
    _id: str,
    fromSiteId: str,
    toSiteId: str,
    sapKm: num,
    note: str,
  })
  .passthrough();

export const sapAliasSchema = z
  .object({
    _id: str,
    kind: str,
    label: str,
    orgSiteId: str,
    status: str,
    score: num,
  })
  .passthrough();

export const sapTripDetailSchema = z
  .object({
    trip: z.object({ _id: str }).passthrough(),
    sap: tripSapSchema,
    routeKm: sapRouteKmSchema.nullish(),
    candidates: z
      .object({
        plantLabels: z.array(z.string()).nullish(),
        dropLabels: z.array(z.string()).nullish(),
        suggestions: z.array(sapAliasSchema).nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export const sapLaneListSchema = z
  .object({
    rows: z.array(
      z
        .object({
          id: str,
          source: str,
          fromLabel: str,
          toLabel: str,
          verdict: str,
          sapValues: z.array(z.number()).nullish(),
          gps: z
            .object({ medianLadenKm: num, p90: num, n: num, trucks: num })
            .passthrough()
            .nullish(),
          register: z.object({ medianKm: num, spreadKm: num, n: num }).passthrough().nullish(),
        })
        .passthrough(),
    ),
    total: num,
    page: num,
    limit: num,
    totals: z.object({ lanes: num, over: num, noSap: num, extraKm: num }).passthrough().nullish(),
  })
  .passthrough();

const matchSite = z.object({ orgSiteId: str, name: str }).passthrough();
export const sapMatchReviewSchema = z
  .object({
    plants: z.array(
      z
        .object({
          label: str,
          laneCount: num,
          sites: z.array(matchSite).nullish(),
          suggestions: z.array(matchSite).nullish(),
        })
        .passthrough(),
    ),
    drops: z.array(
      z
        .object({
          orgSiteId: str,
          name: str,
          label: str,
          tripCount: num,
          matched: z.boolean().nullish(),
          suggestions: z.array(sapAliasSchema).nullish(),
        })
        .passthrough(),
    ),
    unnamedDrops: z
      .object({
        count: num,
        top: z.array(z.object({ lat: num, lng: num, tripCount: num }).passthrough()).nullish(),
      })
      .passthrough()
      .nullish(),
    unusedLabels: num,
  })
  .passthrough();

export const sapImportSchema = z
  .object({
    dryRun: z.boolean().nullish(),
    rows: num,
    lanes: num,
    written: num,
    skipped: z.array(z.unknown()).nullish(),
    rejectedNumericLabels: z.array(z.unknown()).nullish(),
    possibleDuplicates: z.array(z.unknown()).nullish(),
  })
  .passthrough();

export const sapDeleteSchema = z.object({ ok: z.boolean() }).passthrough();

/* ── SAP-wise performance (C5) ─────────────────────────────────────────────
 * Every optional numeric is allowed to be null, because the server refuses to
 * guess: no measured km/L means null and a `noMoneyReason`, not zero. A schema
 * that coerced null to 0 would reintroduce the exact lie the API refuses to
 * tell, so these stay nullable end to end. */

/** Where a rupee/km figure came from. Shown beside the figure, always. */
export const MONEY_SOURCES = ['THIS_TRUCK', 'ORG_MEDIAN', 'NONE'];
export const RATE_SOURCES = ['THIS_TRUCK_RATE', 'ORG_MEDIAN_RATE', 'CONFIG_FALLBACK'];

export const sapPerformanceRowSchema = z
  .object({
    group: str,
    label: str,
    trips: num,
    within: num,
    over: num,
    under: num,
    noKm: num,
    multiSapTrips: num,
    extraKm: num,
    savedKm: num,
    sapKmPaid: num,
    avgDeltaPct: num,
    worstDeltaPct: num,
    vehicles: num,
    trucks: z.array(z.string()).nullish(),
    kmPerL: num,
    kmPerLSource: z.enum(MONEY_SOURCES).nullish(),
    inrPerL: num,
    inrPerLSource: z.enum(RATE_SOURCES).nullish(),
    extraLitres: num,
    extraInr: num,
    noMoneyReason: str,
  })
  .passthrough();

export const sapPerformanceSchema = z
  .object({
    rows: z.array(sapPerformanceRowSchema),
    groupBy: str,
    trips: num,
    asOf: str,
    stale: z.boolean().nullish(),
    source: str,
    cached: z.boolean().nullish(),
  })
  .passthrough();

export const sapLossLaneSchema = z
  .object({
    lane: str,
    fromPlaceRoot: str,
    toPlaceRoot: str,
    trips: num,
    shortfallKmPerTrip: num,
    shortfallKmPerMonth: num,
    shortfallInrPerTrip: num,
    shortfallInrPerMonth: num,
    litresPerMonth: num,
    kmPerL: num,
    kmPerLSource: str,
    inrPerL: num,
    inrPerLSource: str,
    noMoneyReason: str,
  })
  .passthrough();

export const sapLossLanesSchema = z
  .object({
    rows: z.array(sapLossLaneSchema),
    kmSource: str,
    pricedFrom: z
      .object({ kmPerL: num, kmPerLSource: str, inrPerL: num, inrPerLSource: str })
      .passthrough()
      .nullish(),
  })
  .passthrough();

/* ── Customer / plant / delivery-point master (C5) ────────────────────────── */

const masterRowSchema = z
  .object({
    line: num,
    customerCode: str,
    customerName: str,
    plantLabel: str,
    pointLabel: str,
    declaredBasis: str,
    status: z.enum(['MATCHED', 'PARTIAL', 'UNMAPPED', 'REJECTED']).nullish(),
    errors: z.array(z.string()).nullish(),
    reasons: z.array(z.string()).nullish(),
    matched: z
      .object({
        plant: z.object({ orgSiteId: str, via: str }).passthrough().nullish(),
        deliveryPoint: z.object({ orgSiteId: str, via: str }).passthrough().nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export const sapCustomerMasterImportSchema = z
  .object({
    dryRun: z.boolean().nullish(),
    sourceFile: str,
    columns: z
      .object({
        found: z.array(z.string()).nullish(),
        missing: z.array(z.string()).nullish(),
        unknown: z.array(z.string()).nullish(),
        headerNames: z.record(z.string()).nullish(),
      })
      .passthrough()
      .nullish(),
    rows: z.array(masterRowSchema),
    summary: z.record(z.unknown()).nullish(),
  })
  .passthrough();

export const sapCustomerMasterSchema = z
  .object({
    rows: z.array(masterRowSchema),
    counts: z
      .object({
        MATCHED: num,
        PARTIAL: num,
        UNMAPPED: num,
        REJECTED: num,
      })
      .passthrough()
      .nullish(),
    placesLinked: num,
    pendingMaster: z.boolean().nullish(),
  })
  .passthrough();
