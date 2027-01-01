import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('./IntelligenceService', () => ({
  default: { getIssues: vi.fn() },
}));

import IntelligenceService from './IntelligenceService';
import IssuesTab from './IssuesTab';

const issues = {
  items: [
    {
      id: 'iss-81',
      kind: 'ACCOUNT_DISCONNECTED',
      severity: 'act',
      accountName: 'GNB Buxar Fleet',
      title: 'FleetEdge account stopped sending data',
      detail: 'No report from 4 trucks on this account since 1 Nov, 9:00 am.',
      advice: 'Re-link the account so live data comes back.',
      firstSeenAt: '2026-11-01T09:00:00Z',
      lastSeenAt: '2026-11-02T18:30:00Z',
      occurrences: 1,
      evidence: [],
      action: { kind: 'RECONNECT', label: 'Reconnect account', to: '/settings/fleetedge-accounts' },
    },
    {
      id: 'iss-77',
      kind: 'GPS_FROZEN',
      severity: 'watch',
      registrationNumber: 'WB11F0162',
      title: 'GPS freezes on WB11F0162',
      detail: 'The position stopped changing for 24 minutes while the truck was moving on NH19.',
      advice: 'Check the GPS antenna cable.',
      firstSeenAt: '2026-10-28T05:00:00Z',
      lastSeenAt: '2026-11-01T09:30:00Z',
      occurrences: 3,
      evidence: [],
      action: null,
    },
  ],
  total: 2,
  counts: { good: 0, info: 0, watch: 1, act: 1 },
};

/** The master table lists one row per kind; open it to see the trucks. */
const kindRow = (label) => screen.getByRole('button', { name: `${label}: show trucks` });
const openKind = (label) => fireEvent.click(kindRow(label));

describe('IssuesTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps an empty linked Needs you tone visible instead of falling back to All', async () => {
    IntelligenceService.getIssues.mockResolvedValue({ items: [], total: 0 });
    render(
      <MemoryRouter initialEntries={['/intelligence?tab=issues&issueTone=act']}>
        <IssuesTab />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('button', { name: 'Needs you 0', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('opens the Digest critical-issues shortcut with Needs you selected and watch kinds excluded', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);
    render(
      <MemoryRouter initialEntries={['/intelligence?tab=issues&issueTone=act']}>
        <IssuesTab from="2026-11-04" to="2026-11-04" />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('button', { name: 'Needs you 1', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(kindRow('Account stopped sending data')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'GPS freezes: show trucks' }),
    ).not.toBeInTheDocument();
  });

  it('lists the open issues as kinds that open to their trucks and advice', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await screen.findByRole('button', { name: 'GPS freezes: show trucks' });
    expect(kindRow('Account stopped sending data')).toBeInTheDocument();

    openKind('GPS freezes');
    openKind('Account stopped sending data');

    expect(screen.getByText('WB11F0162')).toBeInTheDocument();
    expect(screen.getAllByText('GNB Buxar Fleet')).toHaveLength(2);
    expect(screen.getByText('Check the GPS antenna cable.')).toBeInTheDocument();
    screen
      .getAllByRole('link', { name: /Reconnect account/ })
      .forEach((link) => expect(link).toHaveAttribute('href', '/settings/fleetedge-accounts'));
  });

  it('puts the kind that needs the owner first', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);
    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await screen.findByRole('button', { name: 'GPS freezes: show trucks' });
    const order = screen
      .getAllByRole('button', { name: /: show trucks$/ })
      .map((button) => button.getAttribute('aria-label'));
    expect(order).toEqual([
      'Account stopped sending data: show trucks',
      'GPS freezes: show trucks',
    ]);
  });

  it('groups the trucks of one kind under one row with the advice said once', async () => {
    const silent = (id, reg, days) => ({
      id,
      kind: 'NO_DATA',
      severity: 'act',
      registrationNumber: reg,
      title: `No data from ${reg}`,
      detail: `No reading for ${days} days, while the telematics account feeding this truck is healthy.`,
      advice: 'Check that the tracker has power and the SIM is active.',
      firstSeenAt: '2026-10-28T05:00:00Z',
      lastSeenAt: '2026-11-03T23:40:00Z',
      occurrences: 1,
      evidence: [],
      action: { kind: 'CALL_DEALER', label: 'Check the tracker’s power and SIM', to: null },
    });
    IntelligenceService.getIssues.mockResolvedValue({
      items: [
        silent('a', 'WB11G1562', 4),
        silent('b', 'WB11M2162', 27),
        silent('c', 'WB11E9762', 13),
      ],
      total: 3,
      counts: { act: 3, watch: 0, good: 0, info: 0 },
    });
    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await screen.findByRole('button', { name: 'No data: show trucks' });
    openKind('No data');
    const table = within(screen.getByRole('row', { name: 'No data findings' }));
    expect(table.getByText('WB11G1562')).toBeInTheDocument();
    expect(table.getByText('WB11M2162')).toBeInTheDocument();
    expect(table.getByText('WB11E9762')).toBeInTheDocument();
    // The date is when the truck went quiet, not the night it was last checked.
    expect(table.getAllByText(/^Since 28 Oct/)).toHaveLength(3);
    expect(
      screen.getAllByText('Check that the tracker has power and the SIM is active.'),
    ).toHaveLength(1);
  });

  it('collapses repeated daily snapshots before counts and keeps different kinds separate', async () => {
    const snapshot = (id, kind, date) => ({
      id,
      kind,
      severity: 'act',
      registrationNumber: 'WB11A1234',
      title: `${kind} finding`,
      detail: 'Review the latest recorded finding.',
      firstSeenAt: `${date}T08:00:00Z`,
      lastSeenAt: `${date}T08:00:00Z`,
      occurrences: 1,
      evidence: [],
    });
    IntelligenceService.getIssues.mockResolvedValue({
      items: [
        snapshot('old', 'NO_DATA', '2026-11-01'),
        snapshot('new', 'NO_DATA', '2026-11-02'),
        snapshot('gps', 'GPS_FROZEN', '2026-11-02'),
      ],
      total: 3,
    });
    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('button', { name: 'Needs you 1' })).toBeInTheDocument();
    openKind('No data');
    openKind('GPS freezes');
    ['No data findings', 'GPS freezes findings'].forEach((name) =>
      expect(within(screen.getByRole('row', { name })).getAllByText('WB11A1234')).toHaveLength(1),
    );
  });

  it('shows a truck’s dated findings and map link when a kind opens', async () => {
    IntelligenceService.getIssues.mockResolvedValue({
      ...issues,
      items: [
        {
          ...issues.items[1],
          evidence: [
            {
              at: '2026-10-28T13:43:56Z',
              text: 'Frozen 152 min, speed up to 38 km/h',
              link: { label: 'Open', to: '/live-tracking?v=WB11F0162' },
            },
          ],
        },
      ],
    });
    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await screen.findByRole('button', { name: 'GPS freezes: show trucks' });
    expect(screen.queryByText('Frozen 152 min, speed up to 38 km/h')).not.toBeInTheDocument();
    openKind('GPS freezes');
    expect(screen.getByText('Frozen 152 min, speed up to 38 km/h')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Open on the map/ })).toHaveAttribute(
      'href',
      '/live-tracking?v=WB11F0162',
    );
  });

  it('counts the tone switch', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    const tones = await screen.findByRole('group', { name: 'Filter the issues' });
    expect(within(tones).getByRole('button', { name: /^All/ })).toHaveTextContent('All2');
    expect(within(tones).getByRole('button', { name: /^Needs you/ })).toHaveTextContent(
      'Needs you1',
    );
  });

  it('shows the eight issue categories as tabs and narrows the list by the one picked', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    const tabs = await screen.findByRole('tablist', { name: 'Issue categories' });
    fireEvent.click(within(tabs).getByRole('tab', { name: /^GPS/ }));

    expect(kindRow('GPS freezes')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Account stopped sending data: show trucks' }),
    ).not.toBeInTheDocument();
  });

  it('filters the list by the tone that was picked', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await screen.findByRole('button', { name: 'GPS freezes: show trucks' });
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Filter the issues' })).getByRole('button', {
        name: /^Needs you/,
      }),
    );

    expect(
      screen.queryByRole('button', { name: 'GPS freezes: show trucks' }),
    ).not.toBeInTheDocument();
    expect(kindRow('Account stopped sending data')).toBeInTheDocument();
  });

  it('says everything is fine when there is nothing wrong', async () => {
    IntelligenceService.getIssues.mockResolvedValue({
      items: [],
      total: 0,
      counts: { act: 0, watch: 0 },
    });

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(/No open issues returned for this selection/),
    ).toBeInTheDocument();
  });

  it('says the endpoint is still being built on a 404', async () => {
    IntelligenceService.getIssues.mockRejectedValue({ status: 404 });

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText(/is being built/)).toBeInTheDocument());
  });

  it('shows the reason the backend is holding the list back', async () => {
    IntelligenceService.getIssues.mockResolvedValue({
      held: true,
      why: { text: 'Issues are being rebuilt.', basis: 'From 1 Oct' },
    });

    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Issues are being rebuilt.')).toBeInTheDocument();
  });

  it('leads with what needs the owner now', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);
    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    const briefing = within(await screen.findByRole('region', { name: 'Issues briefing' }));
    expect(briefing.getByText('GNB Buxar Fleet')).toBeInTheDocument();
    expect(briefing.queryByText('WB11F0162')).not.toBeInTheDocument();
  });

  it('uses one shared search across all issue kinds', async () => {
    IntelligenceService.getIssues.mockResolvedValue(issues);
    render(
      <MemoryRouter>
        <IssuesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    const search = await screen.findByRole('searchbox', { name: 'Search all issues' });
    expect(screen.getAllByRole('searchbox')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Issues', exact: true })).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'WB11F0162' } });
    expect(kindRow('GPS freezes')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Account stopped sending data: show trucks' }),
    ).not.toBeInTheDocument();
  });
});
