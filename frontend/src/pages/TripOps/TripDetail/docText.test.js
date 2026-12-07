import { describe, expect, it } from 'vitest';
import { phaseText, ocrText } from './docText';

describe('docText', () => {
  it('names the phase or nothing', () => {
    expect(phaseText('DURING')).toBe('During the trip');
    expect(phaseText('UNKNOWN')).toBeNull();
  });

  it('says how sure the reading is', () => {
    expect(ocrText({ status: 'DONE', confidence: 0.82 })).toBe('Read, to confirm · 82% sure');
    expect(ocrText(null)).toBe('Not read');
  });
});
