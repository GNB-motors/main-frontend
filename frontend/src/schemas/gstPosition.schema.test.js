import { describe, it, expect } from 'vitest';
import { parseWith } from './validate.js';

const parse = (data) =>
  parseWith('gstPositionSchema', () => import('./gstPosition.schema.js'), data);

describe('gstPosition.schema.js', () => {
  it('accepts the position as the API sends it', async () => {
    const data = {
      month: '2026-12',
      fy: '2026-27',
      option: 'FCM_18',
      output: { gst: 100000, taxable: 555555, bills: 12 },
      credit: { eligible: 60000, ineligible: 5000, bills: 9 },
      carriedIn: 10000,
      cashToPay: 30000,
      carriedOut: 25000,
      keepPer100: 60,
      whatIf5: {
        yourGstAt5: 30000,
        creditLost: 60000,
        netDifference: -30000,
        why: 'the 5 % option loses the credit',
      },
      dueDate: '2026-12-20T00:00:00Z',
      untaxedBills: { count: 0, before: null },
      notes: ['One bill has no HSN yet'],
      asOf: null,
    };
    expect(await parse(data)).toEqual(data);
  });

  it('accepts an answer that leaves every field out', async () => {
    expect(await parse({})).toEqual({});
  });

  it('rejects a position whose output is not a set of numbers', async () => {
    await expect(parse({ output: 'none' })).rejects.toThrow();
  });
});
