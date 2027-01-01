import { describe, expect, it } from 'vitest';
import {
  checkView,
  coverageText,
  doubtsOf,
  fuelChecksLink,
  kpiValues,
  resultChips,
  tabOf,
  uncheckedGroups,
} from './fuelChecksModel';

const AT = '2026-12-21T20:40:00.000Z';
const row = (extra = {}) => ({
  id: 'case:c1',
  source: 'CASE',
  result: 'LOSS',
  registrationNumber: 'WB01ZZ0001',
  at: AT,
  place: 'Test Yard',
  beforeL: 212.4,
  afterL: 126,
  litres: 86.4,
  inr: 7862.4,
  ...extra,
});

describe('one row in the words of the owner', () => {
  it('says when, where, how much and what it was', () => {
    expect(checkView(row())).toMatchObject({
      label: 'Likely loss',
      when: '22 Dec, 2:10 am',
      where: 'Test Yard',
      levels: '212.4 L → 126 L',
      litres: '86.4 L',
      inr: '₹7,862',
    });
  });

  it('gives a gauge fault no price and an unknown place no coordinates', () => {
    const view = checkView(row({ result: 'GAUGE', place: null, lat: 22.5, lng: 88.3 }));
    expect(view).toMatchObject({ inr: '—', where: 'Place not known' });
  });

  it('shows the answer that was given', () => {
    expect(checkView(row({ result: 'GAUGE', answer: { value: 'MECHANIC' } })).label).toBe(
      'Sent to mechanic',
    );
  });

  it('a whole day has no time and no place, and says when the gauge read 0', () => {
    const day = row({
      source: 'DAY',
      result: 'DAY_SHORT',
      at: '2026-12-20T18:30:00.000Z',
      day: { zeroReading: true },
    });
    expect(checkView(day)).toMatchObject({ when: '21 Dec', where: 'Whole day' });
    expect(doubtsOf(day)[0]).toMatch(/The gauge read 0 L/);
    expect(doubtsOf(row())).toEqual([]);
  });

  it('survives a result this page does not know', () => {
    expect(checkView(row({ result: 'SOMETHING_NEW' })).label).toBe('Other');
  });
});

describe('what could be checked', () => {
  const coverage = {
    trucks: 14,
    checked: 1,
    unchecked: [
      { reason: 'NEVER_SENT', count: 12, trucks: [{ registrationNumber: 'WB01ZZ0002' }] },
      { reason: 'TOO_FEW', count: 1, trucks: [{ registrationNumber: 'WB01ZZ0003', lastAt: AT }] },
    ],
  };

  it('is one sentence with the reasons', () => {
    expect(coverageText(coverage)).toBe(
      'Checked: 1 of 14 trucks. 12 send no fuel level, 1 has too few readings.',
    );
    expect(coverageText({ trucks: 3, checked: 3, unchecked: [] })).toBe('Checked: 3 of 3 trucks.');
    expect(
      coverageText({ trucks: 2, checked: 0, unchecked: [{ reason: 'NEVER_SENT', count: 2 }] }),
    ).toBe('None of the 2 trucks can be checked. 2 send no fuel level.');
    expect(coverageText(null)).toBeNull();
  });

  it('tells since when a truck is silent', () => {
    const [group] = uncheckedGroups({
      unchecked: [
        { reason: 'LATE', count: 1, trucks: [{ registrationNumber: 'WB01ZZ0004', lastAt: AT }] },
      ],
    });
    expect(group.trucks[0].last).toBe('last on 22 Dec, 2:10 am');
  });

  it('prints no 0 when nothing could be checked', () => {
    const unknown = { likelyLoss: null, litres: null, inr: null };
    expect(kpiValues(unknown)).toEqual({
      loss: 'Cannot be checked',
      diesel: '—',
      gauge: '—',
      answer: '—',
    });
    expect(
      kpiValues({ likelyLoss: 0, litres: 0, inr: 0, gaugeTrucks: 1, toAnswer: 0 }),
    ).toMatchObject({ loss: '0', diesel: '0 L, ₹0', gauge: '1' });
    // A truck without a diesel price: the litres stay, the money is not guessed.
    expect(kpiValues({ likelyLoss: 1, litres: 80, inr: null }).diesel).toBe('80 L');
  });
});

describe('filters and links', () => {
  it('counts "All" without the results that are only shown when picked', () => {
    const chips = resultChips({ LOSS: 1, GAUGE: 2, CAME_BACK: 5, SMALL: 0 }, '');
    expect(chips.map((c) => [c.label, c.count])).toEqual([
      ['All', 3],
      ['Likely loss', 1],
      ['Gauge fault', 2],
      ['Level came back', 5],
    ]);
    expect(resultChips({}, 'DAY_SHORT').map((c) => c.key)).toEqual(['', 'DAY_SHORT']);
  });

  it.each([
    ['', 'cases'],
    ['fuelView=drain', 'cases'],
    ['fuelSubview=instances', 'cases'],
    ['fuelView=hotspots', 'places'],
    ['fuelView=hotspots&fuelTab=cases', 'cases'],
    ['fuelTab=places', 'places'],
  ])('opens the right tab for "%s"', (query, tab) => {
    expect(tabOf(new URLSearchParams(query))).toBe(tab);
  });

  it('links to whole IST days', () => {
    expect(fuelChecksLink({ vehicle: 'WB01ZZ0001', from: AT, caseId: 'c1' })).toBe(
      '/fuel-checks?vehicle=WB01ZZ0001&from=2026-12-22&to=2026-12-22&case=c1',
    );
    expect(fuelChecksLink()).toBe('/fuel-checks');
  });
});
