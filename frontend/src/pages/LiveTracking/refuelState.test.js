import { expect, it } from 'vitest';
import { refuelState } from './refuelState';

it.each(['CRITICAL', 'REFUEL_SOON'])('marks %s as needing refuel', (status) => {
  expect(refuelState({ status }).tone).toBe('needed');
});

it('only labels a confirmed OK status Normal', () => {
  expect(refuelState({ status: 'OK' })).toEqual({ label: 'Normal', tone: 'normal' });
  expect(refuelState(null)).toEqual({ label: 'No data', tone: 'unknown' });
  expect(refuelState({ status: 'UNRECOGNIZED' }).tone).toBe('unknown');
});

it('keeps loading and failed readings separate from normal fuel', () => {
  expect(refuelState(null, { loading: true }).label).toBe('Checking…');
  expect(refuelState({ status: 'OK' }, { error: new Error() }).label).toBe('Unavailable');
});
