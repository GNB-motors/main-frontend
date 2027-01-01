import { describe, expect, it } from 'vitest';
import {
  amountNote,
  classFacts,
  crossingKey,
  evidenceText,
  knownAmount,
  reasonText,
  sameTripCrossings,
} from './tollCrossingFacts';

describe('why a crossing has no amount', () => {
  it('does not blame the truck class when the plaza has no published rate', () => {
    expect(reasonText('NO_PUBLISHED_RATE')).toBe('This plaza is not in any published toll list');
    expect(reasonText('NO_RATE_ON_FILE')).toMatch(/not with a rate for this truck class/);
  });

  it('has words for every code the server sends, and no guess for an unknown one', () => {
    const fallback = reasonText('SOMETHING_NEW');
    for (const code of [
      'NO_PUBLISHED_RATE',
      'NO_TOLL_PLACE',
      'NO_RATE_ON_FILE',
      'NOT_YET_EFFECTIVE',
      'ZERO_RATE',
      'RATE_CONFLICT',
      'VEHICLE_CLASS_UNKNOWN',
      'RETURN_HISTORY_PENDING',
    ])
      expect(reasonText(code)).not.toBe(fallback);
    expect(reasonText(null)).toBe(fallback);
  });
});

describe('the known amount of a group', () => {
  it('is not known when no charge has an amount', () => {
    expect(knownAmount({ charges: 27, knownInr: 0, unknownPasses: 27 })).toEqual({
      text: 'Not known',
      partial: false,
      unknown: true,
    });
  });
  it('is partial when some have none, and complete when all have one', () => {
    expect(knownAmount({ charges: 3, knownInr: 500, unknownPasses: 1 })).toMatchObject({
      text: '₹500',
      partial: true,
    });
    expect(knownAmount({ charges: 2, knownInr: 0, unknownPasses: 0 })).toMatchObject({
      text: '₹0',
      partial: false,
    });
    expect(knownAmount({ charges: 0, knownInr: 0, unknownPasses: 0 }).text).toBe('—');
  });
});

describe('the facts of one crossing', () => {
  it('names the evidence, or says it is not known', () => {
    expect(evidenceText('ROAD_EDGE')).toMatch(/road passes through/);
    expect(evidenceText(null)).toBe('Not known');
    expect(evidenceText(undefined)).toBe('Not known');
  });

  it('shows the class with what it was read from', () => {
    expect(classFacts({ group: 'bus', source: 'MODEL_GVW', basis: '1916 LPT SWB (19 t)' })).toEqual(
      { label: 'Bus / 2 axle', basis: '1916 LPT SWB (19 t) · from the truck model' },
    );
    expect(classFacts({ group: null, source: null, basis: null })).toEqual({
      label: 'Not known',
      basis: null,
    });
    expect(classFacts({ group: null, source: 'CONFLICT', basis: '2 axle vs 6 axle' }).basis).toBe(
      'Our records disagree: 2 axle vs 6 axle',
    );
    expect(classFacts(null).label).toBe('Not known');
  });

  it('says how the amount stands', () => {
    expect(amountNote({ reconciled: true, amountInr: 500 })).toMatch(/accepted bill replaces/);
    expect(amountNote({ amountInr: null, unknownReason: 'RATE_CONFLICT' })).toMatch(/disagree/);
    expect(amountNote({ amountInr: 500 })).toMatch(/No bill has been matched/);
  });

  it('finds the other crossings of the trip in time order, not of another trip', () => {
    const row = (tripId, at) => ({ vehicleId: 'v', tripId, crossedAt: at, plazaKey: at });
    const here = row('t1', '2026-12-25T09:00:00Z');
    const later = row('t1', '2026-12-25T12:00:00Z');
    const earlier = row('t1', '2026-12-25T06:00:00Z');
    const other = row('t2', '2026-12-25T07:00:00Z');
    expect(sameTripCrossings([later, here, other, earlier], here)).toEqual([earlier, later]);
    expect(sameTripCrossings([row(null, 'x')], row(null, 'x'))).toEqual([]);
    expect(crossingKey(here)).not.toBe(crossingKey(other));
  });
});
