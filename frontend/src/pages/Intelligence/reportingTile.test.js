import { describe, expect, it } from 'vitest';
import { reportingTile } from './reportingTile';

const fleet = {
  trucks: 130,
  reporting: 127,
  silent: 2,
  neverReported: 1,
  disconnected: 0,
  quiet: [
    { registrationNumber: 'WB11F4562', lastDataAt: '2026-12-20T19:19:55Z' },
    { registrationNumber: 'WB01AB6001', lastDataAt: '2026-10-01T06:01:57Z' },
    { registrationNumber: 'WB11E5562', lastDataAt: null },
  ],
};

describe('reportingTile', () => {
  it('counts from the live readings and names the trucks that are not reporting', () => {
    const tile = reportingTile(fleet);
    expect(tile).toMatchObject({ value: '127', suffix: 'of 130', tone: 'watch' });
    expect(tile.context).toBe('2 silent · 1 never sent data');
    expect(tile.why.text).toBe('Not reporting: WB11F4562, WB01AB6001, WB11E5562.');
  });

  it('answers for one truck, including one no issue is raised for', () => {
    expect(reportingTile(fleet, { vehicle: 'WB11F0162' }).value).toBe('Yes');
    expect(reportingTile(fleet, { vehicle: 'wb01 ab 6001' })).toMatchObject({
      value: 'Silent',
      tone: 'act',
    });
    expect(reportingTile(fleet, { vehicle: 'WB11E5562' }).context).toBe('Never sent any data');
  });

  it('says why there is no number instead of claiming the whole fleet reports', () => {
    const ended = { trucks: 130, reporting: null, silent: null, neverReported: null, quiet: null };
    expect(reportingTile(ended)).toMatchObject({ value: null });
    expect(reportingTile(ended).context).toMatch(/has ended/);
    // A backend that does not measure it yet sends the fleet size twice.
    expect(reportingTile({ trucks: 130, reporting: 130, disconnected: 0 }).value).toBeNull();
    expect(reportingTile(null, { loading: true }).context).toBe('Loading…');
    expect(reportingTile(fleet, { driver: 'd1' }).value).toBeNull();
  });
});
