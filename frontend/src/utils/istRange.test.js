import { describe, expect, it } from 'vitest';
import {
  hasTime,
  joinMoment,
  momentEnd,
  momentStart,
  rangeProblem,
  rangeText,
  readMoment,
  toMoment,
} from './istRange';

const NOW = new Date('2026-12-27T06:00:00Z');

describe('a moment in a link', () => {
  it('reads a day and a day with an hour, and nothing else', () => {
    expect(readMoment('2026-12-23')).toEqual({ day: '2026-12-23', time: '' });
    expect(readMoment('2026-12-23T11:00')).toEqual({ day: '2026-12-23', time: '11:00' });
    for (const bad of ['', null, '23-12-2026', '2026-02-31', '2026-12-23T25:00', '2026-12-23T1'])
      expect(readMoment(bad)).toBeNull();
  });

  it('writes the hour only when it changes the period', () => {
    expect(joinMoment('2026-12-23', '00:00', '00:00')).toBe('2026-12-23');
    expect(joinMoment('2026-12-23', '', '23:59')).toBe('2026-12-23');
    expect(joinMoment('2026-12-23', '13:00', '23:59')).toBe('2026-12-23T13:00');
  });

  it('takes the instants other pages put in a link', () => {
    expect(toMoment('2026-12-22T18:30:00.000Z', '00:00')).toBe('2026-12-23');
    expect(toMoment('2026-12-23T18:29:59.999Z', '23:59')).toBe('2026-12-23');
    expect(toMoment(new Date('2026-12-23T05:30:00Z'), '00:00')).toBe('2026-12-23T11:00');
    expect(toMoment('nonsense', '00:00')).toBeNull();
    expect(toMoment(null, '00:00')).toBeNull();
  });

  it('is Indian time, and a plain day is the whole day', () => {
    expect(momentStart('2026-12-23').toISOString()).toBe('2026-12-22T18:30:00.000Z');
    expect(momentEnd('2026-12-23').toISOString()).toBe('2026-12-23T18:29:59.999Z');
    expect(momentStart('2026-12-23T11:00').toISOString()).toBe('2026-12-23T05:30:00.000Z');
    expect(momentEnd('2026-12-23T13:00').toISOString()).toBe('2026-12-23T07:30:00.000Z');
  });
});

describe('a chosen period', () => {
  const day = '2026-12-23';

  it('refuses an end before the start', () => {
    expect(rangeProblem({ from: day, to: day })).toBe('');
    expect(rangeProblem({ from: `${day}T11:00`, to: `${day}T13:00` })).toBe('');
    expect(rangeProblem({ from: `${day}T13:00`, to: `${day}T11:00` })).toMatch(/after the start/);
    expect(rangeProblem({ from: `${day}T13:00`, to: day })).toBe('');
    expect(rangeProblem({ from: '', to: day })).toMatch(/Pick a start/);
  });

  it('counts the first and the last day against the limit', () => {
    const range = { from: '2026-12-16T22:00', to: '2026-12-23T01:00' };
    expect(rangeProblem(range, { maxDays: 8 })).toBe('');
    expect(rangeProblem(range, { maxDays: 7 })).toMatch(/up to 7 days/);
  });

  it('is named with its hours when it has them', () => {
    expect(rangeText({ from: day, to: day }, NOW)).toBe('23 Dec 2026');
    expect(rangeText({ from: '2026-12-20', to: day }, NOW)).toBe('20 Dec – 23 Dec');
    expect(rangeText({ from: '2025-12-30', to: '2026-01-02' }, NOW)).toBe(
      '30 Dec 2025 – 2 Jan 2026',
    );
    expect(rangeText({ from: `${day}T11:00`, to: `${day}T13:00` }, NOW)).toBe(
      '23 Dec 2026, 11:00 – 13:00',
    );
    expect(rangeText({ from: '2026-12-22T18:00', to: day }, NOW)).toBe(
      '22 Dec, 18:00 – 23 Dec, 23:59',
    );
    expect(hasTime({ from: day, to: day })).toBe(false);
  });
});
