import { describe, expect, it } from 'vitest';
import { checkName, detailsRead, flagsOf } from './receiptFlags';

describe('the flags of a receipt', () => {
  it('puts the unusual fill first, then every failed check, with the server’s own words', () => {
    const flags = flagsOf({
      refillCheck: { unusual: true, reasons: ['Only 0 km were driven since the last fill.'] },
      checks: [
        {
          name: 'READINGS_CONFLICT',
          result: 'fail',
          detail: 'The pump photos show 356 L and 39.5 L.',
        },
        { name: 'LITRES_MATCH', result: 'unknown', detail: 'Not said.' },
        { name: 'PUMP_MATH', result: 'pass', detail: 'The amount matches.' },
        { name: 'TIME_PRESENT', result: 'fail', detail: 'No time on the photo.' },
      ],
    });
    expect(flags).toEqual([
      {
        key: 'UNUSUAL',
        short: 'Unusual fill',
        detail: 'Only 0 km were driven since the last fill.',
      },
      {
        key: 'READINGS_CONFLICT',
        short: 'Pump photos differ',
        detail: 'The pump photos show 356 L and 39.5 L.',
      },
    ]);
  });

  it('has none when nothing was checked, and never hides a check it does not know', () => {
    expect(flagsOf({})).toEqual([]);
    expect(flagsOf(null)).toEqual([]);
    expect(flagsOf({ checks: [{ name: 'NEW_CHECK', result: 'fail', detail: 'x' }] })[0].short).toBe(
      'NEW_CHECK',
    );
    expect(checkName('__proto__')).toBe('__proto__');
  });
});

describe('how many details were read', () => {
  it('counts what is there and names what is not', () => {
    const row = {
      vehicleReg: 'WB01AB1234',
      litres: 247.77,
      rate: 100.9,
      amount: 24999.99,
      photos: [{ url: 'https://example.com/p.jpg' }],
      time: { value: '2026-12-11T16:43:00Z', source: 'stamp' },
    };
    expect(detailsRead(row)).toEqual({ found: 6, of: 7, missing: ['odometer'] });
    expect(detailsRead({}).found).toBe(0);
  });

  it('says nothing about how sure the reading is: a failed check does not change it', () => {
    const row = { litres: 10, checks: [{ name: 'LITRES_MATCH', result: 'fail' }] };
    expect(detailsRead(row).found).toBe(detailsRead({ litres: 10 }).found);
  });
});
