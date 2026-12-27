import { describe, expect, it } from 'vitest';
import { filterInbox, reviewTarget } from './inboxModel';

describe('inbox source destinations', () => {
  it('opens the truck a plate-scoped alert names, and nothing for an org-level one', () => {
    for (const source of ['ownerAlerts', 'fleetAlerts', 'documents', 'incidents']) {
      expect(reviewTarget({ subjectKey: 'MH 12/A', sources: [{ source }] })).toEqual({
        to: '/vehicles/MH%2012%2FA',
        label: 'Open vehicle',
      });
    }
    expect(reviewTarget({ subjectKey: 'ORG', sources: [] })).toBeNull();
  });
  it('routes a condition to the page where it is acted on', () => {
    expect(reviewTarget({ condition: 'FUEL_RISK', subjectKey: 'MH12AB1234' })).toEqual({
      to: '/vehicles/MH12AB1234?tab=fuel',
      label: 'Review fuel',
    });
    expect(reviewTarget({ condition: 'CHALLAN', subjectKey: 'MH12AB1234' })).toEqual({
      to: '/challans',
      label: 'View challans',
    });
    expect(reviewTarget({ condition: 'EWB_AT_RISK', subjectKey: 'ORG' })).toEqual({
      to: '/papers',
      label: 'View papers',
    });
    expect(reviewTarget({ condition: 'TYRE', subjectKey: 'MH12AB1234' })).toEqual({
      to: '/vehicles/MH12AB1234?tab=tyres',
      label: 'View tyres',
    });
  });
  it('opens the fuel drop itself when the last report names its case', () => {
    expect(
      reviewTarget({
        condition: 'FUEL_RISK',
        subjectKey: 'WB01ZZ0001',
        latest: { caseId: 'c/1', at: '2026-12-20T20:00:00.000Z' },
      }),
    ).toEqual({
      to: '/fuel-checks?from=2026-12-21&to=2026-12-21&case=c%2F1',
      label: 'Review fuel drop',
    });
    expect(
      reviewTarget({ condition: 'TYRE', subjectKey: 'WB01ZZ0001', latest: { caseId: 'c1' } }).to,
    ).toBe('/vehicles/WB01ZZ0001?tab=tyres');
  });
  it('keeps a specific support ticket action', () => {
    expect(reviewTarget({ sources: [{ source: 'supportTicket', refId: 't1' }] })).toEqual({
      ticketId: 't1',
      label: 'Open ticket',
    });
  });
  it('opens a hotspot by its source reference', () => {
    expect(
      reviewTarget({
        condition: 'HOTSPOT_REVIEW',
        sources: [{ source: 'hotspotWatch', refId: 'h1' }],
      }).to,
    ).toBe('/place-hub?tab=fuel&hotspot=h1');
  });
  it('opens the very detour an alert is about, and the list when it names none', () => {
    const item = { condition: 'DEVIATION', subjectKey: 'MH12AB1234' };
    expect(reviewTarget({ ...item, sources: [{ source: 'deviations', refId: 'dev/1' }] })).toEqual({
      to: '/route-hub?tab=deviation&d=dev%2F1',
      label: 'View route',
    });
    expect(reviewTarget({ ...item, sources: [{ source: 'deviations' }] })).toEqual({
      to: '/route-hub?tab=deviation',
      label: 'View route',
    });
  });
  it('uses exact status, severity, source and case-insensitive search together', () => {
    const row = {
      status: 'OPEN',
      severity: 'critical',
      subjectLabel: 'MH12',
      sources: [{ source: 'ownerAlerts' }],
    };
    expect(
      filterInbox([row], { query: 'mh12', severity: 'critical', source: 'ownerAlerts' }),
    ).toEqual([row]);
    expect(filterInbox([row], { status: 'ACKNOWLEDGED' })).toEqual([]);
  });
});

it('opens the vehicle when a mixed owner report has no condition-specific home', () => {
  expect(
    reviewTarget({
      subjectKey: 'WB11G1262',
      sources: [
        { source: 'ownerAlerts', code: 'REFUEL_ESTIMATED', at: '2026-09-24T10:00:00.000Z' },
        { source: 'ownerAlerts', code: 'FUEL_SIPHON_SUSPECTED', at: '2026-11-13T10:00:00.000Z' },
      ],
    }),
  ).toEqual({ to: '/vehicles/WB11G1262', label: 'Open vehicle' });
});
