import { expect, it } from 'vitest';
import { inboxAlertFeed } from './inboxAlertFeed';
const row = {
  id: 'group',
  condition: 'FUEL_RISK',
  label: 'Check fuel',
  subjectKey: 'WB11F8162',
  severity: 'caution',
  status: 'OPEN',
  lastSeenAt: '2026-12-09T10:00:00Z',
  sources: [
    { source: 'ownerAlerts', code: 'FUEL_SIPHON_SUSPECTED', detail: 'Owner finding' },
    { source: 'fleetAlerts', code: 'FuelDrainAlert', detail: 'Provider finding' },
  ],
};
it('keeps multiple sources as one alert with the inbox id and severity', () => {
  const result = inboxAlertFeed({ items: [row] });
  expect(result.records).toHaveLength(1);
  expect(result.records[0]).toMatchObject({
    id: 'group',
    title: 'Check fuel',
    severity: 'WARNING',
    vehicleNumber: 'WB11F8162',
    message: 'Owner finding\nProvider finding',
  });
  expect(result.meta.counts).toEqual({ critical: 0, warning: 1 });
});
it('preserves review state and filters without inventing plates', () => {
  const data = { items: [row, { ...row, id: 'org', subjectKey: 'ORG', status: 'ACKNOWLEDGED' }] };
  expect(inboxAlertFeed(data, { acknowledged: false }).records.map((r) => r.id)).toEqual(['group']);
  expect(inboxAlertFeed(data, { acknowledged: true }).records[0]).toMatchObject({
    id: 'org',
    vehicleNumber: null,
  });
  expect(inboxAlertFeed(data, { from: '2026-12-10T00:00:00Z' }).records).toEqual([]);
});
