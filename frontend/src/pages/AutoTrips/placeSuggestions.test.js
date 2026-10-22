import { describe, it, expect } from 'vitest';
import {
  confidenceBadge,
  duplicateWarning,
  pickerVisibility,
  rankReason,
  toPickOption,
  toPickOptions,
} from './placeSuggestions';

describe('toPickOption', () => {
  it('labels a place with its visit count', () => {
    expect(toPickOption({ id: 'a', name: 'Reliance Plant', visitCount: 12 }).label).toBe(
      'Reliance Plant · 12 visits',
    );
  });
  it('says "visit" in the singular and omits the suffix at zero', () => {
    expect(toPickOption({ id: 'a', name: 'Pump 1', visitCount: 1 }).label).toBe('Pump 1 · 1 visit');
    expect(toPickOption({ id: 'a', name: 'Pump 1', visitCount: 0 }).label).toBe('Pump 1');
  });
  it('keeps the shadow confidence fields so the badge can report them', () => {
    const opt = toPickOption({
      id: 'a',
      name: 'Yard',
      confidence: 0.42,
      lowConfidence: true,
      stoppageCount: 5,
      confidentStoppageCount: 2,
      confidenceCut: 0.72,
      confidenceRadiusM: 64,
      confidenceSource: 'SHADOW',
    });
    expect(opt.confidence).toBe(0.42);
    expect(opt.lowConfidence).toBe(true);
    expect(opt.stoppageCount).toBe(5);
    expect(opt.confidentStoppageCount).toBe(2);
    // The org's own learned numbers travel with the record, so nothing in the
    // UI has to invent a threshold of its own.
    expect(opt.confidenceCut).toBe(0.72);
    expect(opt.confidenceRadiusM).toBe(64);
    expect(opt.confidenceSource).toBe('SHADOW');
  });
  it('drops rows with no id, which is what a malformed record looks like', () => {
    expect(toPickOptions([{ name: 'No id' }, { id: 'b', name: 'Real' }]).map((o) => o.id)).toEqual([
      'b',
    ]);
  });
});

describe('pickerVisibility', () => {
  it('always offers the low-confidence places: the flag is shadow', () => {
    const v = pickerVisibility();
    expect(v.includeLowConfidence).toBe(true);
    expect(v.reason).toContain('SHADOW');
  });
});

describe('confidenceBadge', () => {
  it('names the score as shadow and says which side of the org cut it fell on', () => {
    const b = confidenceBadge({
      confidenceSource: 'SHADOW',
      confidence: 0.2,
      lowConfidence: true,
      stoppageCount: 5,
      confidentStoppageCount: 1,
      confidenceCut: 0.72,
      confidenceRadiusM: 64,
    });
    expect(b.tone).toBe('shadow-low');
    expect(b.label).toContain('Shadow score');
    expect(b.label).toContain('20%');
    expect(b.detail).toContain('1 of 5 stoppages');
    expect(b.detail).toContain('64 m circle');
    // And it is explicit that the place is still on offer.
    expect(b.detail).toContain('Still offered');
  });

  it('never grades good against a fixed half — it reports the org learned cut', () => {
    // 40% would be "fair" under be#123's LOW_CONFIDENCE_CUTOFF = 0.5. The org
    // that learned a cut of 0.3 is fine with 40%, and the badge must agree.
    const ok = confidenceBadge({
      confidenceSource: 'SHADOW',
      confidence: 0.4,
      lowConfidence: false,
      confidenceCut: 0.3,
    });
    expect(ok.tone).toBe('shadow');
    expect(ok.detail).toContain('0.3');
    expect(ok.detail).toContain('Measurement only');

    // Same score, an org that learned 0.9 — the badge flips with the cut.
    const flagged = confidenceBadge({
      confidenceSource: 'SHADOW',
      confidence: 0.4,
      lowConfidence: true,
      confidenceCut: 0.9,
    });
    expect(flagged.tone).toBe('shadow-low');
  });

  it('admits it has not scored the place instead of saying 0%', () => {
    const b = confidenceBadge({ confidence: null });
    expect(b.tone).toBe('unknown');
    expect(b.label).toBe('Not scored yet');
  });

  it('has no exported cutoff constant to drift out of step with the server', async () => {
    const mod = await import('./placeSuggestions');
    expect(mod.LOW_CONFIDENCE_CUTOFF).toBeUndefined();
  });
});

describe('rankReason', () => {
  it('credits the prefix tier first, matching the server order', () => {
    expect(rankReason({ name: 'Reliance Plant', visitCount: 900 }, { typed: 'Rel' })).toBe(
      'Starts with “Rel”',
    );
  });
  it('falls back to frequency, then to saying there is no data', () => {
    expect(rankReason({ name: 'Adani', visitCount: 4 }, { typed: 'zzz' })).toContain('4 stoppages');
    expect(rankReason({ name: 'Adani', visitCount: 0 }, { typed: 'zzz' })).toContain(
      'No recorded stoppages',
    );
  });
});

describe('duplicateWarning', () => {
  const nearby = {
    items: [
      { id: 'a', name: 'Balaji Plant', distanceM: 42.4, status: 'CONFIRMED', lowConfidence: false },
      { id: 'b', name: 'Balaji gate', distanceM: 88, status: 'CONFIRMED', lowConfidence: true },
      { id: 'c', name: 'Old yard', distanceM: 95, status: 'REJECTED' },
    ],
    radiusM: 120,
  };

  it('says nothing when there is no nearby place', () => {
    expect(duplicateWarning({ items: [] })).toBeNull();
    expect(duplicateWarning(null)).toBeNull();
  });

  it('warns with the nearest place and how many others are close', () => {
    const w = duplicateWarning(nearby);
    expect(w.headline).toBe('Possible duplicate');
    expect(w.detail).toContain('Balaji Plant');
    expect(w.detail).toContain('42 m');
    expect(w.detail).toContain('plus 1 more');
  });

  it('quotes the cap the server actually used, which is the org learned one', () => {
    expect(duplicateWarning(nearby).detail).toContain('learned 120 m cap');
  });

  it('ignores a rejected site and the place being edited', () => {
    const w = duplicateWarning(nearby, { excludeId: 'a' });
    expect(w.candidates.map((c) => c.id)).toEqual(['b']);
    expect(w.detail).toContain('Balaji gate');
  });

  it('warns the same way whether or not the nearest place is flagged', () => {
    // be#123 softened the tone for a low-confidence neighbour, which reads as
    // "this duplicate warning is less serious". It is not — it is the same
    // warning, and the flag is shadow.
    expect(duplicateWarning(nearby).tone).toBe('warn');
    expect(duplicateWarning({ ...nearby, items: [nearby.items[1]] }).tone).toBe('warn');
  });
});