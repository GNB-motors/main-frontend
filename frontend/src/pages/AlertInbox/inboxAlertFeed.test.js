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
it('carries the short form of an item, and invents none for an older backend', () => {
  const latest = { at: '2026-12-26T02:18:00Z', text: 'The gauge went from 57 L to 38 L.' };
  const [short, old] = inboxAlertFeed({
    items: [
      {
        ...row,
        todo: 'Have the gauge checked.',
        reportCount: 21,
        since: '2026-12-08T02:00:00Z',
        lastAt: latest.at,
        latest: { ...latest, caseId: 'c1' },
        earlier: [{ at: '2026-12-25T02:00:00Z', text: 'Earlier one.' }, { text: null }],
      },
      row,
    ],
  }).records;
  expect(short).toMatchObject({
    what: latest.text,
    todo: 'Have the gauge checked.',
    reportCount: 21,
    caseId: 'c1',
  });
  expect(short.earlier).toHaveLength(1);
  expect(old).toMatchObject({ what: 'Owner finding', todo: null, reportCount: null, earlier: [] });
});
