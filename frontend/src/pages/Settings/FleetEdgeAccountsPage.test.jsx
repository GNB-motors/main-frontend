import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import apiClient from '../../utils/axiosConfig';
import FleetLinkContext from '../../contexts/fleetLinkContext';
import { indexLinkHealth } from '../../lib/fleetLink';
import { getUserRole } from '../../utils/session.js';
import FleetEdgeAccountsPage from './FleetEdgeAccountsPage.jsx';
import AccountChecks from '../DailyDigest/redesign/AccountChecks.jsx';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));
vi.mock('../../utils/session.js', () => ({ getUserRole: vi.fn() }));

const portal = {
  _id: '6ad97fe18edff101253b03dc',
  source: 'IALERT_PORTAL',
  externalAccountId: 'ialert:299314',
  friendlyName: 'BD ROADLINES iALERT portal',
  status: 'ACTIVE',
  vehicleCount: 0,
};
const tata = {
  _id: 'tata-account',
  source: 'EXTENSION',
  externalAccountId: 'U16451868559667502300',
  friendlyName: 'Avinash Pandey',
  status: 'ACTIVE',
  vehicleCount: 119,
};
const session = {
  accountId: 'different-ialert-account-id',
  externalAccountId: '299314',
  accountStatus: 'ACTIVE',
  status: 'ACTIVE',
  canSelfRenew: true,
  vehicleCount: 5,
  lastDataAt: '2026-12-08T18:30:06.856Z',
};
const openPanel = vi.fn();

const digestUrl = '/digest?date=2026-12-27&branch=kolkata#dr-trk-h';

function Navigation({ feeds }) {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="Current page">
        {location.pathname + location.search + location.hash}
      </output>
      <button type="button" onClick={() => navigate(-1)}>
        Browser Back
      </button>
      <Routes>
        <Route path="/digest" element={<AccountChecks feeds={feeds} />} />
        <Route path="/settings/fleetedge-accounts" element={<FleetEdgeAccountsPage />} />
        <Route path="/settings" element={<p>Settings</p>} />
        <Route path="/intelligence" element={<p>Intelligence</p>} />
      </Routes>
    </>
  );
}

function show({
  accounts = [portal, tata],
  rows = [session],
  failure = false,
  search = '',
  initialEntry = `/settings/fleetedge-accounts${search}`,
  feeds = [],
} = {}) {
  apiClient.get.mockImplementation((url) => {
    if (url === '/api/fleetedge/accounts') {
      return Promise.resolve({ data: { data: { accounts } } });
    }
    if (url === '/api/extension/ialert/status') {
      return failure
        ? Promise.reject(new Error('Network Error'))
        : Promise.resolve({ data: { status: 'success', data: rows } });
    }
    if (url === '/api/extension/wheelseye/accounts') return Promise.resolve({ data: { data: [] } });
    throw new Error(`Unexpected request: ${url}`);
  });
  const data = { accounts: [{ accountId: tata._id, state: 'HEALTHY' }] };
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <FleetLinkContext.Provider
        value={{ enabled: true, data, index: indexLinkHealth(data), openPanel }}
      >
        <Navigation feeds={feeds} />
      </FleetLinkContext.Provider>
    </MemoryRouter>,
  );
}

describe('FleetEdge accounts provider connection status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserRole.mockReturnValue('OWNER');
  });

  it.each([
    [
      'Open this account',
      [
        {
          key: 'tata',
          accountName: 'Tata',
          to: '/settings/fleetedge-accounts?account=tata-account',
        },
      ],
    ],
    ['Open GPS accounts', []],
  ])('returns to the same Digest URL after %s', async (label, feeds) => {
    show({ initialEntry: digestUrl, feeds });
    fireEvent.click(screen.getByRole('link', { name: label }));
    await screen.findByText('Avinash Pandey');
    expect(screen.getByLabelText('Current page').textContent).toBe(
      label === 'Open this account'
        ? '/settings/fleetedge-accounts?account=tata-account'
        : '/settings/fleetedge-accounts',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back', exact: true }));
    expect(screen.getByLabelText('Current page').textContent).toBe(digestUrl);
  });

  it('supports browser Back from the Digest account link', async () => {
    show({
      initialEntry: digestUrl,
      feeds: [
        {
          key: 'tata',
          accountName: 'Tata',
          to: '/settings/fleetedge-accounts?account=tata-account',
        },
      ],
    });
    fireEvent.click(screen.getByRole('link', { name: 'Open this account' }));
    await screen.findByText('Avinash Pandey');
    fireEvent.click(screen.getByRole('button', { name: 'Browser Back' }));
    expect(screen.getByLabelText('Current page').textContent).toBe(digestUrl);
  });

  it.each([digestUrl, '/intelligence?tab=issues&vehicle=WB11S6162'])(
    'honours the saved return destination %s when opening an existing history entry',
    async (backTo) => {
      show({
        initialEntry: {
          pathname: '/settings/fleetedge-accounts',
          search: '?account=tata-account',
          state: { backTo },
        },
      });
      await screen.findByText('Avinash Pandey');
      fireEvent.click(screen.getByRole('button', { name: 'Back', exact: true }));
      expect(screen.getByLabelText('Current page').textContent).toBe(backTo);
    },
  );

  it('returns a directly opened account page to fleet data Settings', async () => {
    show({ search: '?account=tata-account' });
    await screen.findByText('Avinash Pandey');
    fireEvent.click(screen.getByRole('button', { name: 'Back', exact: true }));
    expect(screen.getByLabelText('Current page').textContent).toBe('/settings?section=fleet-data');
  });

  it('shows a connected legacy iALERT portal using the same session as the connections panel', async () => {
    show();
    const chip = await screen.findByTitle('iALERT connection details');
    await screen.findByText('Renews on its own.');
    expect(chip).toHaveTextContent('Connected');
    expect(screen.queryByText('Not connected')).not.toBeInTheDocument();
    expect(screen.getByText('5 vehicles')).toBeInTheDocument();
    expect(screen.getByText('119 vehicles')).toBeInTheDocument();
    expect(screen.getByTitle('FleetEdge connection details')).toHaveTextContent('Connected');
    fireEvent.click(chip);
    expect(openPanel).toHaveBeenCalledWith(session.accountId);
    expect(
      apiClient.get.mock.calls.filter(([url]) => url === '/api/extension/ialert/status'),
    ).toHaveLength(1);
  });

  it.each([
    [false, 'Reconnect needed'],
    [true, 'Renewing'],
  ])(
    'uses iALERT session health even when the portal account is ACTIVE (auto renew: %s)',
    async (canSelfRenew, label) => {
      show({ rows: [{ ...session, status: 'NEEDS_REAUTH', canSelfRenew }] });
      expect(await screen.findByText(label)).toBeInTheDocument();
    },
  );

  it.each([
    ['DISABLED', 'Disabled by admin'],
    ['AUTH_FAILED', 'Reconnect needed'],
  ])('respects the portal admin state %s over an active session', async (status, label) => {
    show({ accounts: [{ ...portal, status }] });
    await screen.findByText('5 vehicles');
    expect(screen.getByTitle('iALERT connection details')).toHaveTextContent(label);
    expect(screen.queryByText('Renews on its own.')).not.toBeInTheDocument();
  });

  it('opens on the account a warning is about', async () => {
    const { container } = show({ search: '?account=tata-account' });
    await screen.findByText('Avinash Pandey');
    const linked = container.querySelector('[aria-current="true"]');
    expect(linked).toHaveTextContent('Avinash Pandey');
    expect(linked).toHaveFocus();
  });

  it('moves focus to the new account when the ?account query param changes', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/api/fleetedge/accounts') {
        return Promise.resolve({ data: { data: { accounts: [portal, tata] } } });
      }
      if (url === '/api/extension/ialert/status') {
        return Promise.resolve({ data: { status: 'success', data: [session] } });
      }
      if (url === '/api/extension/wheelseye/accounts') {
        return Promise.resolve({ data: { data: [] } });
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    const data = { accounts: [{ accountId: tata._id, state: 'HEALTHY' }] };
    function Switcher() {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() => navigate(`/settings/fleetedge-accounts?account=${session.accountId}`)}
        >
          Switch account
        </button>
      );
    }
    const { container } = render(
      <MemoryRouter initialEntries={[`/settings/fleetedge-accounts?account=${tata._id}`]}>
        <FleetLinkContext.Provider
          value={{ enabled: true, data, index: indexLinkHealth(data), openPanel }}
        >
          <Switcher />
          <FleetEdgeAccountsPage />
        </FleetLinkContext.Provider>
      </MemoryRouter>,
    );
    await screen.findByText('Avinash Pandey');
    expect(container.querySelector('[aria-current="true"]')).toHaveTextContent('Avinash Pandey');
    expect(container.querySelector('[aria-current="true"]')).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Switch account' }));
    await vi.waitFor(() => {
      const linked = container.querySelector('[aria-current="true"]');
      expect(linked).toHaveTextContent('BD ROADLINES iALERT portal');
      expect(linked).toHaveFocus();
    });
  });

  it('finds the card of an iALERT account by its session, not by its own id', async () => {
    const { container } = show({ search: `?account=${session.accountId}` });
    await vi.waitFor(() =>
      expect(container.querySelector('[aria-current="true"]')).toHaveTextContent(
        'BD ROADLINES iALERT portal',
      ),
    );
    expect(screen.queryByText(/is not in this list/)).not.toBeInTheDocument();
  });

  it('says so when the account is gone, and still lists the others', async () => {
    show({ search: '?account=deleted' });
    expect(await screen.findByText(/is not in this list/)).toBeInTheDocument();
    expect(screen.getByText('Avinash Pandey')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See all connections' }));
    expect(openPanel).toHaveBeenCalledWith('deleted');
  });

  it('respects the iALERT admin state over the active legacy account', async () => {
    show({ rows: [{ ...session, accountStatus: 'DISABLED' }] });
    expect(await screen.findByText('Disabled by admin')).toBeInTheDocument();
  });

  it.each([
    { rows: [] },
    { rows: [{ ...session, externalAccountId: 'another-owner' }] },
    { failure: true },
  ])(
    'shows an unknown connection when iALERT has no matching health result: %j',
    async (options) => {
      show(options);
      expect(await screen.findByText('Connection status unavailable')).toBeInTheDocument();
      expect(screen.queryByText('Not connected')).not.toBeInTheDocument();
    },
  );

  it('does not request iALERT status without portal accounts', async () => {
    show({ accounts: [tata] });
    await screen.findByText(tata.friendlyName);
    expect(apiClient.get.mock.calls.some(([url]) => url === '/api/extension/ialert/status')).toBe(
      false,
    );
  });

  it('does not call the restricted iALERT endpoint for other roles', async () => {
    getUserRole.mockReturnValue('DRIVER');
    show();
    expect(await screen.findByText('Connection status unavailable')).toBeInTheDocument();
    expect(apiClient.get.mock.calls.some(([url]) => url === '/api/extension/ialert/status')).toBe(
      false,
    );
  });
});
