import { describe, expect, it } from 'vitest';
import {
  autoTripFuelIncidentReviewSchema,
  autoTripFuelSummarySchema,
  autoTripSchema,
} from './autoTrip.schema.js';
import { hotspotIncidentsSchema } from './hotspotIncidents.schema.js';
import { drainMapSchema } from './drainMap.schema.js';

const incident = {
  key: 'theft:a1',
  kind: 'THEFT_ALERT',
  sources: ['THEFT_ALERT', 'PARKED_DROP'],
  startAt: '2026-11-20T08:00:00.000Z',
  endAt: '2026-11-20T08:00:00.000Z',
  litres: 17,
  before: 289,
  after: 272,
  lat: 22.3,
  lng: 87.3,
  place: null,
  leg: 'LADEN',
};

describe('fuel incident fields are optional on every response', () => {
  it('trip fuel summary parses with and without incidents', () => {
    expect(autoTripFuelSummarySchema.safeParse({ tripId: 't1' }).success).toBe(true);
    expect(autoTripFuelSummarySchema.safeParse({ tripId: 't1', fuelIncidents: null }).success).toBe(
      true,
    );
    const parsed = autoTripFuelSummarySchema.parse({ tripId: 't1', fuelIncidents: [incident] });
    expect(parsed.fuelIncidents[0]).toMatchObject({ key: 'theft:a1', leg: 'LADEN' });
  });

  it('trip list rows parse with and without the summary', () => {
    const row = { _id: 't1', registrationNumber: 'WB1', status: 'COMPLETE' };
    expect(autoTripSchema.safeParse(row).success).toBe(true);
    expect(autoTripSchema.safeParse({ ...row, fuelIncidentSummary: null }).success).toBe(true);
    expect(
      autoTripSchema.parse({ ...row, fuelIncidentSummary: { count: 2, litres: 34 } })
        .fuelIncidentSummary,
    ).toEqual({ count: 2, litres: 34 });
  });

  it('hotspot incidents and drain-map events accept a trip or none', () => {
    const base = { hotspotId: 'h', shared: false, items: [{ id: 'a', kind: 'THEFT' }] };
    expect(hotspotIncidentsSchema.safeParse(base).success).toBe(true);
    expect(
      hotspotIncidentsSchema.safeParse({
        ...base,
        items: [{ id: 'a', kind: 'THEFT', trip: { id: 't1' } }],
      }).success,
    ).toBe(true);
    expect(
      hotspotIncidentsSchema.safeParse({ ...base, items: [{ id: 'a', kind: 'THEFT', trip: null }] })
        .success,
    ).toBe(true);
    const map = {
      buckets: [{ cell: 'c', events: [{ id: 'e', trip: { id: 't1' } }, { id: 'f' }] }],
    };
    expect(drainMapSchema.safeParse(map).success).toBe(true);
  });
});

describe('the answer about a fuel drop', () => {
  it('parses the answered drop and the trip totals the server sends back', () => {
    const body = {
      incident: {
        ...incident,
        review: 'FALSE',
        reviewAt: '2026-11-30T04:00:00.000Z',
        reviewBy: 'u1',
        litresAtReview: 17,
        evidenceChanged: false,
      },
      summary: { count: 0, litres: 0, waivedCount: 1, waivedLitres: 17, matchedAt: null, rev: 2 },
    };
    const parsed = autoTripFuelIncidentReviewSchema.parse(body);
    expect(parsed.incident.review).toBe('FALSE');
    expect(parsed.summary.waivedLitres).toBe(17);
  });

  it('an unanswered drop carries no review fields and still parses', () => {
    expect(
      autoTripFuelIncidentReviewSchema.parse({ incident, summary: null }).incident.review,
    ).toBeUndefined();
    expect(
      autoTripSchema.parse({
        _id: 't1',
        fuelIncidentSummary: { count: 1, litres: 5, waivedCount: 2, waivedLitres: null },
      }).fuelIncidentSummary.waivedCount,
    ).toBe(2);
  });
});
