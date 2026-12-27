import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { attentionGroups } from '../briefingModel';
import AccountChecks from './AccountChecks';

const show = (failingFeeds) => {
  const { feeds } = attentionGroups({
    vehicles: [],
    byId: { dataHealth: { rows: { failingFeeds } } },
  });
  render(
    <MemoryRouter>
      <AccountChecks feeds={feeds} />
    </MemoryRouter>,
  );
};

describe('AccountChecks', () => {
  it('names the account, says what is wrong and since when, and opens that account', () => {
    show([
      {
        accountId: 'a1',
        accountName: 'Main account',
        problem: 'LOGIN',
        since: '2026-12-20T04:39:00Z',
        trucks: 119,
        trucksFresh: 0,
        action: { to: '/settings/fleetedge-accounts?account=a1' },
      },
      {
        accountId: 'a2',
        accountName: 'Second account',
        problem: 'SILENT',
        since: null,
        lastDataAt: '2026-12-18T10:00:00Z',
        trucks: 5,
        action: { to: '/settings/fleetedge-accounts?account=a2' },
      },
      {
        accountId: 'a3',
        accountName: 'Third account',
        problem: 'NO_DATA',
        since: null,
        lastDataAt: '2026-12-17T10:00:00Z',
        trucks: 2,
        action: { to: '/settings/fleetedge-accounts?account=a3' },
      },
      {
        accountId: 'a4',
        accountName: 'Fourth account',
        problem: null,
        since: null,
        lastDataAt: null,
        trucks: 1,
        action: { to: '/settings/fleetedge-accounts?account=a4' },
      },
    ]);
    const [login, silent, noData, unknown] = screen.getAllByRole('listitem');
    expect(login).toHaveTextContent('Main account');
    expect(login).toHaveTextContent('The login no longer works. Sign in again. Since 20 Dec');
    expect(login).toHaveTextContent('Trucks on this account: 119');
    expect(silent).toHaveTextContent(
      'no truck has sent data in the last 24 hours. Last data 18 Dec',
    );
    expect(noData).toHaveTextContent(
      'no truck has sent data in the last 24 hours. Last data 17 Dec',
    );
    expect(unknown).toHaveTextContent('Check this account.');
    expect(unknown).not.toHaveTextContent('no truck has sent data');
    expect(
      screen.getAllByRole('link', { name: 'Open this account' }).map((a) => a.getAttribute('href')),
    ).toEqual([
      '/settings/fleetedge-accounts?account=a1',
      '/settings/fleetedge-accounts?account=a2',
      '/settings/fleetedge-accounts?account=a3',
      '/settings/fleetedge-accounts?account=a4',
    ]);
  });

  it('still opens the accounts page for a server that does not name the account', () => {
    show([{ consecutiveFailedPulls: 5, lastFailureReason: 'timed out after 30s' }]);
    expect(screen.getByRole('link', { name: 'Open GPS accounts' })).toHaveAttribute(
      'href',
      '/settings/fleetedge-accounts',
    );
  });
});
