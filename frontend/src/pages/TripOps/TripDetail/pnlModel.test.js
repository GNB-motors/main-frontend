import { describe, expect, it } from 'vitest';
import { pnlLines } from './pnlModel';

describe('pnlLines', () => {
  it('keeps each line’s basis and draws estimates as estimates', () => {
    const lines = pnlLines({
      revenue: { value: 40000, basis: 'ACTUAL' },
      costs: [
        {
          tag: { path: 'COST/FUEL', label: 'Fuel' },
          amount: { value: 12000, basis: 'ESTIMATED', source: 'km ÷ km/L' },
          count: 0,
        },
        {
          tag: { path: 'COST/TOLL' },
          amount: { value: null, basis: 'UNKNOWN', missing: ['2 tolls not priced'] },
        },
      ],
      totalCost: { value: 12000, basis: 'ESTIMATED' },
      margin: { value: 28000, basis: 'ESTIMATED' },
      perKm: { value: 102.5, basis: 'ESTIMATED' },
      degraded: [{ part: 'fuel', reason: 'no bills' }],
    });
    expect(lines.revenue.text).toBe('₹40,000');
    expect(lines.costs[0]).toMatchObject({ label: 'Fuel', estimated: true });
    expect(lines.costs[1]).toMatchObject({
      label: 'Toll',
      unknown: true,
      why: 'Missing: 2 tolls not priced',
    });
    expect(lines.perKm.text).toMatch(/\/km$/);
    expect(lines.degraded).toHaveLength(1);
  });

  it('makes margin unknown when revenue is unknown', () => {
    const lines = pnlLines({
      revenue: { value: null, basis: 'UNKNOWN', missing: ['rate'] },
      totalCost: { value: 5000, basis: 'ACTUAL' },
      margin: { value: -5000, basis: 'ACTUAL' },
    });
    expect(lines.margin.unknown).toBe(true);
    expect(lines.margin.text).toBe('—');
    expect(lines.margin.why).toBe('Missing: revenue');
  });

  it('returns null before the P&L arrives', () => {
    expect(pnlLines(null)).toBeNull();
  });
});

describe('pnlLines with unpriced costs (UCF)', () => {
  it('UCF-6 a partial total, an unknown toll and an unknown margin say what is missing', () => {
    const lines = pnlLines({
      revenue: { value: 40000, basis: 'ACTUAL' },
      costs: [
        {
          tag: { path: 'COST/TOLL' },
          amount: { value: null, basis: 'UNKNOWN', missing: ['3 tolls not priced'] },
        },
      ],
      totalCost: { value: 12000, basis: 'PARTIAL', missing: ['3 tolls not priced'] },
      margin: { value: null, basis: 'UNKNOWN', missing: ['3 tolls not priced'] },
      perKm: { value: 30, basis: 'PARTIAL' },
    });
    expect(lines.total.text).toBe('≥ ₹12,000');
    expect(lines.total.partial).toBe(true);
    expect(lines.total.why).toBe('Not counted: 3 tolls not priced');
    expect(lines.costs[0].text).toBe('—');
    expect(lines.costs[0].why).toBe('Missing: 3 tolls not priced');
    expect(lines.margin.unknown).toBe(true);
    expect(lines.margin.text).toBe('—');
    expect(lines.margin.why).toBe('Missing: 3 tolls not priced');
    expect(lines.perKm.text).toBe('≥ ₹30/km');
  });
});
