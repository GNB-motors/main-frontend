import { describe, expect, it } from 'vitest';
import whereNextGuess from './whereNextGuess';

const NOW = new Date('2026-12-08T06:00:00Z').getTime();
const answer = (top, extra = {}) => ({ held: false, destinations: top ? [top] : [], ...extra });
const DALMIA = {
  place: { name: 'DALMIA SALBANI' },
  reason: 'usually goes here after JK BUXAR (4 of 5 times)',
  eta: { at: '2026-12-08T07:33:00Z' },
};

describe('whereNextGuess', () => {
  it('names the top guess as a guess, with its ETA', () => {
    const guess = whereNextGuess(answer(DALMIA), NOW);
    expect(guess.text).toBe('likely to Dalmia Salbani · ETA 1:03 PM');
    expect(guess.title).toContain('not an assigned drop');
    expect(guess.title).toContain('seen 4 of 5 times');
  });

  it('leaves the ETA off when there is none', () => {
    expect(whereNextGuess(answer({ ...DALMIA, eta: null }), NOW).text).toBe(
      'likely to Dalmia Salbani',
    );
  });

  it('says nothing when held, empty, unnamed or the ETA has passed', () => {
    expect(whereNextGuess(answer(DALMIA, { held: true }), NOW)).toBeNull();
    expect(whereNextGuess(answer(null), NOW)).toBeNull();
    expect(whereNextGuess(null, NOW)).toBeNull();
    expect(whereNextGuess(answer({ ...DALMIA, place: { name: 'Unnamed place' } }), NOW)).toBeNull();
    expect(
      whereNextGuess(answer({ ...DALMIA, eta: { at: '2026-12-08T05:00:00Z' } }), NOW),
    ).toBeNull();
  });
});
