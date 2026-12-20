import { describe, it, expect } from 'vitest';
import keyOnNote from './keyOnNote';

describe('keyOnNote', () => {
  it('spells out the upper-bound sum from same-model trucks', () => {
    const note = keyOnNote({
      durationMin: 30,
      litres: 0.43,
      rupees: 42.78,
      keyOnRate: { litresPerHour: 0.85, source: 'PEERS', donorCount: 33 },
    });
    expect(note.label).toBe('key on, upper bound');
    expect(note.title).toBe(
      'This truck sends only its key-on signal, so the engine itself is not measured. ' +
        'Diesel is an upper bound: 30 min key on × 0.85 L/h (median idle burn of 33 same-model trucks) = 0.43 L, ₹43.',
    );
  });

  it('names the truck’s own burn when it has one', () => {
    const note = keyOnNote({
      durationMin: 29,
      litres: 0.87,
      rupees: null,
      keyOnRate: { litresPerHour: 1.79, source: 'OWN' },
    });
    expect(note.title).toContain("29 min key on × 1.79 L/h (this truck's own idle burn) = 0.87 L.");
  });

  it('says no diesel is charged when there is no burn rate', () => {
    const note = keyOnNote({ durationMin: 12, litres: null, keyOnRate: null });
    expect(note.label).toBe('key on, engine not measured');
    expect(note.title).toBe(
      'This truck sends only its key-on signal, so the engine itself is not measured. ' +
        'No idle burn is known for it yet, so no diesel is charged.',
    );
  });
});
