import { describe, expect, it } from 'vitest';
import { checkGstin } from './gstin';

describe('checkGstin (same rule as the backend)', () => {
  it('accepts real GSTINs', () => {
    for (const g of ['27AAPFU0939F1ZV', '27AAACR5055K1Z7', '33AAACH7409R1Z8', '07AAAGM0289C1ZL']) {
      expect(checkGstin(g)).toMatchObject({ valid: true, stateCode: g.slice(0, 2) });
    }
  });

  it('accepts lower case and spaces around it', () => {
    expect(checkGstin(' 27aapfu0939f1zv ').valid).toBe(true);
  });

  it('refuses a typo in the check character', () => {
    expect(checkGstin('27AAPFU0939F1ZX')).toMatchObject({ valid: false, stateCode: '27' });
  });

  it('refuses the wrong length and a bad state code', () => {
    expect(checkGstin('2AAPFU0939F1ZV').reason).toMatch(/15 characters/);
    expect(checkGstin('99AAPFU0939F1ZV').reason).toMatch(/not a GST state code/);
  });

  it('treats an empty value as not given', () => {
    expect(checkGstin('')).toMatchObject({ valid: true, empty: true });
  });
});
