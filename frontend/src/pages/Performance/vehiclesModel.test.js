import { describe, expect, it } from 'vitest';
import { providerLabel } from './vehiclesModel';

describe('providerLabel', () => {
  it('names every GPS provider, and says when none is known', () => {
    expect(['TATA', 'IALERT', 'WHEELSEYE', null].map(providerLabel)).toEqual([
      'Tata',
      'iALERT',
      'WheelsEye',
      'Provider not on record',
    ]);
  });
});
