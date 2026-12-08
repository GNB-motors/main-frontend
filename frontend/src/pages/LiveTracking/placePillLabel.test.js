import { describe, expect, it } from 'vitest';
import { pillLabel, showsPillLabels, PILL_LABEL_MIN_ZOOM } from './placePillLabel.js';

describe('place pill labels', () => {
  it('shows names only from street zoom', () => {
    expect(showsPillLabels(PILL_LABEL_MIN_ZOOM - 1)).toBe(false);
    expect(showsPillLabels(PILL_LABEL_MIN_ZOOM)).toBe(true);
    expect(showsPillLabels(undefined)).toBe(false);
  });

  it('labels a named place and skips unnamed ones', () => {
    expect(pillLabel({ name: 'Punjabi Dhaba' })).toMatchObject({
      text: 'Punjabi Dhaba',
      className: 'lt-place-pill-label',
    });
    expect(pillLabel({ name: 'Unnamed place' })).toBeNull();
    expect(pillLabel({ name: '  ' })).toBeNull();
    expect(pillLabel(null)).toBeNull();
  });

  it('shortens long names', () => {
    const label = pillLabel({ name: 'Tata Motors Commercial Vehicle Dealer - Prerana Motors' });
    expect(label.text.length).toBeLessThanOrEqual(28);
    expect(label.text.endsWith('…')).toBe(true);
  });
});
