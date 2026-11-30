import { describe, expect, it } from 'vitest';
import { countText, filterOrgs, historyText, windowText } from './orgUsageRows';

describe('superadmin App usage rows', () => {
  it('says how much history an organization has', () => {
    expect(historyText('LEARNED')).toBe('Enough to compare');
    expect(historyText('INSUFFICIENT')).toBe('Collecting history');
  });

  it('never shows an organization with nothing recorded as 0 opens', () => {
    expect(countText(0, 'INSUFFICIENT')).toBe('—');
    expect(countText(1234, 'LEARNED')).toBe('1,234');
    expect(countText(12, 'INSUFFICIENT')).toBe('12');
  });

  it('formats the data window and searches by name', () => {
    expect(windowText({ from: '2026-11-01', to: '2026-11-28' })).toBe('2026-11-01 – 2026-11-28');
    expect(windowText({ from: null, to: null })).toBe('—');
    const orgs = [{ name: 'BD Roadlines' }, { name: 'Asansol Carriers' }];
    expect(filterOrgs(orgs, 'road').map((o) => o.name)).toEqual(['BD Roadlines']);
  });
});
