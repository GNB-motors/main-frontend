import { describe, expect, it } from 'vitest';
import {
  dropsHeadline,
  fuelChecksHref,
  fuelDropsCellText,
  fuelDropsCellTitle,
  isWaived,
  reviewView,
  withSavedReviews,
  fuelIncidentMarks,
  incidentView,
  incidentsOf,
  withFuelIncidents,
} from './tripFuelIncidents';

const drop = (over = {}) => ({
  key: 'theft:a1',
  kind: 'THEFT_ALERT',
  sources: ['THEFT_ALERT'],
  startAt: '2026-11-20T08:00:00.000Z',
  endAt: '2026-11-20T08:00:00.000Z',
  litres: 17,
  before: 289,
  after: 272,
  lat: 22.3,
  lng: 87.3,
  place: 'Kharagpur',
  leg: 'LADEN',
  ...over,
});

describe('fuelDropsCellText', () => {
  it('shows the count and litres', () => {
    expect(fuelDropsCellText({ count: 2, litres: 34 })).toBe('2 · 34.0 L');
  });
  it('shows the count alone when litres are unknown', () => {
    expect(fuelDropsCellText({ count: 1, litres: null })).toBe('1');
  });
  it('is a dash for none, for an older server and for nonsense', () => {
    expect(fuelDropsCellText(null)).toBe('—');
    expect(fuelDropsCellText(undefined)).toBe('—');
    expect(fuelDropsCellText({ count: 0, litres: 0 })).toBe('—');
    expect(fuelDropsCellText({ count: 'x' })).toBe('—');
  });
});

describe('incidentsOf / incidentView', () => {
  it('is empty for an older server and sorts oldest first', () => {
    expect(incidentsOf({})).toEqual([]);
    expect(incidentsOf(null)).toEqual([]);
    const later = drop({ key: 'b', startAt: '2026-11-20T10:00:00.000Z' });
    const earlier = drop({ key: 'a', startAt: '2026-11-20T07:00:00.000Z' });
    expect(incidentsOf({ fuelIncidents: [later, earlier] }).map((i) => i.key)).toEqual(['a', 'b']);
  });

  it('reads a drop in plain words, naming every source once', () => {
    const view = incidentView(drop({ sources: ['THEFT_ALERT', 'PARKED_DROP', 'THEFT_ALERT'] }));
    expect(view.title).toBe('Fuel drop alert');
    expect(view.change).toBe('−17 L (289 → 272 L)');
    expect(view.leg).toBe('Loaded');
    expect(view.source).toBe('Seen by FleetEdge alert and tank sensor while parked');
    expect([view.title, view.source].join(' ')).not.toMatch(/theft/i);
  });

  it('keeps unknowns unknown', () => {
    const view = incidentView(
      drop({
        kind: 'UNEXPLAINED',
        sources: null,
        before: null,
        after: null,
        litres: null,
        leg: null,
        place: null,
      }),
    );
    expect(view.title).toBe('Unexplained fuel drop');
    expect(view.change).toBe('Fuel change not reported');
    expect(view.leg).toBeNull();
    expect(view.source).toBe('Seen by fuel balance check');
  });
});

describe('fuelChecksHref', () => {
  it('opens Fuel checks on the truck over the IST days of the drops', () => {
    const href = fuelChecksHref('WB11S6162', [
      drop({ startAt: '2026-11-19T20:00:00.000Z', endAt: '2026-11-19T20:30:00.000Z' }), // 20 Nov IST
      drop({ startAt: '2026-11-21T05:00:00.000Z', endAt: null }),
    ]);
    expect(href).toBe('/fuel-checks?vehicle=WB11S6162&from=2026-11-20&to=2026-11-21');
  });
  it('falls back to the page when nothing is known', () => {
    expect(fuelChecksHref(null, [])).toBe('/fuel-checks');
  });
});

describe('withFuelIncidents', () => {
  const plan = {
    items: [
      { type: 'step', id: 's1', at: '2026-11-20T06:00:00.000Z' },
      { type: 'leg', id: 'l1' },
      { type: 'step', id: 's2', at: '2026-11-20T09:00:00.000Z' },
    ],
  };

  it('puts each drop before the first step after it', () => {
    const out = withFuelIncidents(plan, [drop()]);
    expect(out.items.map((i) => i.id)).toEqual(['s1', 'l1', 'fuel-theft:a1', 's2']);
    expect(out.items[2]).toMatchObject({ type: 'fuel', playAt: '2026-11-20T08:00:00.000Z' });
  });

  it('adds a drop after the last step at the end', () => {
    const out = withFuelIncidents(plan, [drop({ startAt: '2026-11-20T11:00:00.000Z' })]);
    expect(out.items.at(-1).type).toBe('fuel');
  });

  it('keeps empty legs off the delivery replay unless the whole journey is shown', () => {
    const ret = drop({ key: 'r', leg: 'RETURN' });
    expect(withFuelIncidents(plan, [ret])).toBe(plan);
    expect(withFuelIncidents(plan, [ret], { includeAll: true }).items).toHaveLength(4);
  });

  it('returns the plan untouched with nothing to add', () => {
    expect(withFuelIncidents(plan, null)).toBe(plan);
    expect(withFuelIncidents(null, [drop()])).toBeNull();
  });
});

describe('fuelIncidentMarks', () => {
  it('marks drops with a position, filled once the replay has passed them', () => {
    const marks = fuelIncidentMarks(
      [drop(), drop({ key: 'nolat', lat: null })],
      '2026-11-20T09:00:00.000Z',
    );
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ at: { lat: 22.3, lng: 87.3 }, passed: true });
    expect(marks[0].title).toBe('Fuel drop alert · −17 L (289 → 272 L) · Kharagpur');
    expect(fuelIncidentMarks([drop()], '2026-11-20T07:00:00.000Z')[0].passed).toBe(false);
  });
});

describe('answers about a drop', () => {
  it('a false alarm is a plain pin on the replay map, named as one', () => {
    const [mark] = fuelIncidentMarks([drop({ review: 'FALSE' })], null);
    expect(mark.waived).toBe(true);
    expect(mark.title).toMatch(/False alarm · not counted$/);
    expect(fuelIncidentMarks([drop()], null)[0].waived).toBe(false);
  });

  it('a false alarm is waived, a real drop is not, no answer is nothing', () => {
    expect(isWaived(drop({ review: 'FALSE' }))).toBe(true);
    expect(isWaived(drop({ review: 'CONFIRMED' }))).toBe(false);
    expect(reviewView(drop())).toEqual({
      review: null,
      waived: false,
      label: null,
      evidenceChanged: false,
    });
    expect(reviewView(drop({ review: 'FALSE' })).label).toBe('False alarm · not counted');
    expect(reviewView(drop({ review: 'CONFIRMED' })).label).toBe('Checked · real drop');
  });

  it('badges changed evidence only when the server says true', () => {
    expect(reviewView(drop({ review: 'FALSE', evidenceChanged: true })).evidenceChanged).toBe(true);
    expect(reviewView(drop({ review: 'FALSE', evidenceChanged: null })).evidenceChanged).toBe(
      false,
    );
    // No answer, no badge, whatever the field says.
    expect(reviewView(drop({ evidenceChanged: true })).evidenceChanged).toBe(false);
  });

  it('the headline counts open drops and false alarms apart', () => {
    expect(dropsHeadline([])).toBe('No fuel drop on this trip');
    expect(dropsHeadline([drop(), drop({ key: 'b' })])).toBe('2 drops to check');
    expect(dropsHeadline([drop(), drop({ key: 'b', review: 'FALSE' })])).toBe(
      '1 drop to check · 1 false alarm',
    );
    expect(dropsHeadline([drop({ review: 'FALSE' })])).toBe('1 false alarm');
  });

  it('a saved answer replaces the drop, so an undo clears the old answer', () => {
    const list = [drop({ review: 'FALSE' }), drop({ key: 'theft:a2' })];
    const undone = withSavedReviews(list, { 'theft:a1': drop() });
    expect(undone[0].review).toBeUndefined();
    expect(undone[1]).toBe(list[1]);
    expect(withSavedReviews(list, null)).toBe(list);
  });

  it('the trips-table tooltip names the false alarms the count leaves out', () => {
    expect(fuelDropsCellTitle({ count: 2, litres: 30 })).toBe(
      'Fuel drops from Fuel checks · open the trip to see each one',
    );
    expect(fuelDropsCellTitle({ count: 1, waivedCount: 1, waivedLitres: 12 })).toBe(
      'Fuel drops from Fuel checks · open the trip to see each one · 1 marked false alarm (12.0 L), not counted',
    );
    expect(fuelDropsCellTitle({ count: 0, waivedCount: 2, waivedLitres: null })).toBe(
      'No open fuel drop · 2 marked false alarms, not counted',
    );
    expect(fuelDropsCellTitle(null)).toBe('No fuel drop from Fuel checks on this trip');
  });
});
