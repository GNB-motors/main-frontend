import { describe, expect, it } from 'vitest';
import { telemetryDayLabel } from './defLedgerFormat';

describe('telemetry day labels', () => {
  it('changes to Yesterday at midnight IST even when only minutes elapsed', () => {
    const now = new Date('2026-12-08T18:45:00Z');
    expect(telemetryDayLabel('2026-12-08T18:40:00Z', now)).toBe('Today');
    expect(telemetryDayLabel('2026-12-08T18:29:00Z', now)).toBe('Yesterday');
  });
  it('counts older calendar days across months and years', () => {
    const now = new Date('2027-01-01T18:45:00Z');
    expect(telemetryDayLabel('2026-12-31T18:29:00Z', now)).toBe('2 days ago');
  });
  it('does not invent an age for an invalid timestamp', () => {
    expect(telemetryDayLabel('invalid')).toBe('Date unavailable');
  });
});
