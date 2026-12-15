import { describe, expect, it } from 'vitest';
import {
  costRow,
  filterParams,
  monthLabel,
  monthRange,
  statsView,
  summaryColumns,
  summaryRow,
  tripHref,
} from './costsModel';

describe('costsModel', () => {
  it('defaults to this month in IST and sends whole days', () => {
    const range = monthRange(new Date('2026-11-29T20:00:00Z')); // 30 Nov 01:30 IST
    expect(range).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(
      filterParams({ from: '2026-11-01', to: '2026-11-30', vehicleId: '', tag: 'COST/TOLL' }),
    ).toEqual({
      from: '2026-10-31T18:30:00.000Z',
      to: '2026-11-30T18:29:59.999Z',
      tag: 'COST/TOLL',
    });
  });

  it('reads stats from the summary and says when a figure is not reported', () => {
    const view = statsView({
      total: { value: 25000, basis: 'ACTUAL' },
      rows: [
        { key: 'a', count: 3 },
        { key: 'b', count: 2 },
      ],
    });
    expect(view.total.text).toBe('₹25,000');
    expect(view.lines.text).toBe('5');
    expect(view.refunds).toEqual({ text: '—', why: 'The cost summary does not report this yet' });
  });

  it('never turns a missing total into 0', () => {
    expect(statsView(null).total.text).toBe('—');
    expect(statsView({ rows: [] }).lines.text).toBe('—');
  });

  it('shows the line total as partial when a group’s count is unknown', () => {
    const view = statsView({
      rows: [
        { key: 'a', count: 3 },
        { key: 'b', count: null },
      ],
    });
    expect(view.lines).toEqual({
      text: '3',
      partial: true,
      why: 'Partial: counted in 1 of 2 groups',
    });
    expect(statsView({ rows: [{ key: 'a' }] }).lines).toMatchObject({
      text: '—',
      why: 'Line counts not reported',
    });
    expect(statsView({ rows: [{ key: 'a', count: 3 }] }).lines.partial).toBe(false);
  });

  it('labels summary rows by month and tag and spots optional columns', () => {
    expect(monthLabel('2026-11')).toBe('Nov 2026');
    const row = summaryRow({ key: 'COST/TOLL/FASTAG', total: 1200, count: 4 }, 'tag');
    expect(row.label).toBe('Fastag');
    expect(row.total.text).toBe('₹1,200');
    expect(summaryColumns([row])).toEqual({ perKm: false, revenue: false });
    const withKm = summaryRow(
      { key: 'v1', label: 'WB1', total: { value: 100 }, perKm: { value: 4.2, basis: 'ESTIMATED' } },
      'vehicle',
    );
    expect(withKm.perKm.estimated).toBe(true);
  });

  it('shows a refund as a negative amount and links the trip by id or key', () => {
    const row = costRow({
      _id: 'c1',
      amount: 500,
      isRefund: true,
      tags: [{ path: 'COST/REFUND' }],
      paymentMode: 'UPI',
      paidBy: { kind: 'DRIVER', name: 'Raju' },
    });
    expect(row.amount).toBe('−₹500');
    expect(row.payment).toBe('UPI');
    expect(row.paidBy).toBe('Driver · Raju');
    expect(tripHref({ autoTripKey: 'K 1' })).toBe('/auto-trips?search=K%201');
    expect(tripHref({ autoTripId: 'abc', autoTripKey: 'K' })).toBe('/auto-trips/abc');
    expect(costRow({ _id: 'c2', amount: null }).amount).toBe('—');
  });
});

describe('costsModel with unpriced costs (UCF)', () => {
  it('UCF-4 shows an unpriced summary row as a dash with the reason, never ₹0', () => {
    const row = summaryRow(
      {
        key: 'v1',
        label: 'WB1',
        total: { value: null, basis: 'UNKNOWN', missing: ['2 costs have no amount'] },
        count: 2,
      },
      'vehicle',
    );
    expect(row.total.text).toBe('—');
    expect(row.total.text).not.toBe('₹0');
    expect(row.total.unknown).toBe(true);
    expect(row.total.why).toBe('Missing: 2 costs have no amount');
  });

  it('UCF-5 says on the total card how many costs have no amount', () => {
    const view = statsView({
      total: { value: 25000, basis: 'ACTUAL' },
      rows: [{ key: 'a', count: 3 }],
      unpriced: { count: 2 },
    });
    expect(view.total.note).toBe('2 costs have no amount, not in this total');
    expect(view.total.partial).toBe(true);
    // Without an unpriced count the card keeps the basis it has.
    const plain = statsView({
      total: { value: 25000, basis: 'ACTUAL' },
      rows: [{ key: 'a', count: 3 }],
    });
    expect(plain.total.note).toBe('Actual');
    expect(plain.total.partial).toBe(false);
  });
});
