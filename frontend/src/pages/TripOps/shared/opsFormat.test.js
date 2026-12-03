import { describe, expect, it } from 'vitest';
import {
  words,
  measured,
  qtyText,
  shortageText,
  hoursText,
  inr,
  tagText,
  fromDateTimeInput,
} from './opsFormat';
import { opsErrorMessage, conflictCurrent } from './opsErrors';

describe('opsFormat', () => {
  it('turns enums into sentence-case words', () => {
    expect(words('AT_WORKSHOP')).toBe('At workshop');
    expect(words(null)).toBe('');
  });

  it('never shows an unknown amount as 0', () => {
    expect(inr(null)).toBe('—');
    expect(inr(0)).toBe('₹0');
    const m = measured({ value: null, basis: 'UNKNOWN', missing: ['rate'] });
    expect(m.text).toBe('—');
    expect(m.unknown).toBe(true);
    expect(m.why).toBe('Missing: rate');
  });

  it('marks an estimate as estimated', () => {
    const m = measured({ value: 1200, basis: 'ESTIMATED', source: 'km ÷ km/L' });
    expect(m.estimated).toBe(true);
    expect(m.basisText).toBe('Estimated');
  });

  it('keeps an unmapped unit as typed', () => {
    expect(qtyText({ qty: 24.5, unit: 'MT' })).toBe('24.5 MT');
    expect(qtyText({ qty: 3, unit: null, unitRaw: 'drums' })).toBe('3 drums');
    expect(qtyText({ qty: null })).toBe('—');
  });

  it('reads a gain as a gain, not a negative shortage', () => {
    expect(shortageText({ gain: 0.4, unit: 'MT' }).text).toBe('+0.4 MT');
    expect(shortageText({ shortage: null, reason: 'delivered quantity unknown' }).text).toBe('—');
  });

  it('formats hours and tag labels', () => {
    expect(hoursText(50)).toBe('2 d 2 h');
    expect(hoursText(1.5)).toBe('1 h 30 m');
    expect(tagText({ path: 'COST/TOLL/FASTAG' })).toBe('Fastag');
    expect(tagText({ path: 'COST/TOLL', label: 'Road toll' })).toBe('Road toll');
  });

  it('reads a datetime-local value as IST', () => {
    expect(fromDateTimeInput('2026-11-29T10:00')).toBe('2026-11-29T04:30:00.000Z');
  });
});

describe('opsErrors', () => {
  it('explains a conflict and exposes the current version', () => {
    const error = { status: 409, body: { data: { current: { rev: 3 } } } };
    expect(conflictCurrent(error)).toEqual({ rev: 3 });
    expect(opsErrorMessage(error)).toMatch(/Someone else changed this first/);
  });

  it('says a 404 is not available yet, never "ask to switch it on"', () => {
    expect(opsErrorMessage({ status: 404 })).toMatch(/not available on the server yet/);
    expect(opsErrorMessage({ status: 404 })).not.toMatch(/switch/);
  });
});

describe('measured with a partial value (UCF)', () => {
  it('UCF-1 reads a partial amount as a floor and says what it left out', () => {
    const m = measured({
      value: 1200,
      basis: 'PARTIAL',
      source: 'sum of the priced parts',
      missing: ['3 tolls not priced'],
    });
    expect(m.text).toBe('≥ ₹1,200');
    expect(m.basisText).toBe('At least');
    expect(m.why).toBe('Not counted: 3 tolls not priced');
    expect(m.partial).toBe(true);
    expect(m.estimated).toBe(false);
    expect(m.unknown).toBe(false);
  });

  it('UCF-2 leaves an actual amount with nothing missing unchanged', () => {
    const m = measured({ value: 1200, basis: 'ACTUAL', source: 'invoices' });
    expect(m.text).toBe('₹1,200');
    expect(m.basisText).toBe('Actual');
    expect(m.why).toBe('invoices');
    expect(m.partial).toBe(false);
    expect(m.estimated).toBe(false);
  });

  it('UCF-3 leaves an unknown amount unchanged', () => {
    const m = measured({ value: null, basis: 'UNKNOWN', missing: ['rate'] });
    expect(m.text).toBe('—');
    expect(m.unknown).toBe(true);
    expect(m.why).toBe('Missing: rate');
    expect(m.partial).toBe(false);
    expect(m.estimated).toBe(false);
  });
});
