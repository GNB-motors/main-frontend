import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AlertInboxPage from './AlertInboxPage';
import {
  getInbox,
  acknowledgeItem,
  acknowledgeSelected,
  getIncidents,
  getIncidentSummary,
} from '../../services/AlertInboxService';
import { fleetViewService } from '../../services/fleetViewService';
import SupportPortalContext from '../../contexts/supportPortalContext';

vi.mock('../../services/AlertInboxService', () => ({
  getInbox: vi.fn(),
  acknowledgeItem: vi.fn(),
  acknowledgeSelected: vi.fn(),
  getIncidents: vi.fn(),
  getIncidentSummary: vi.fn(),
  acknowledgeIncident: vi.fn(),
  assignIncident: vi.fn(),
  resolveIncident: vi.fn(),
}));
vi.mock('../../services/fleetViewService', () => ({
  fleetViewService: { getAccountsLinkState: vi.fn() },
}));
const fuel = {
  id: 'fuel',
  subjectKey: 'MH12AB1234',
  subjectLabel: 'MH12AB1234',
  label: 'Fuel loss',
  wants: 'Investigate this fuel loss.',
  condition: 'FUEL_RISK',
  severity: 'critical',
  status: 'OPEN',
  sources: [{ source: 'ownerAlerts', refId: 'owner1', detail: '18 litres lost' }],
};
const ticket = {
  id: 'ticket',
  subjectKey: 'TICKET:123',
  subjectLabel: '#123',
  label: 'Support waiting',
  wants: 'Reply to support.',
  condition: 'TICKET_REPLY',
  severity: 'caution',
  status: 'OPEN',
  sources: [{ source: 'supportTicket', refId: 'ticket123' }],
};
const openPortal = vi.fn();
function mount(path = '/alert-inbox') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SupportPortalContext.Provider value={{ enabled: true, openPortal }}>
        <AlertInboxPage />
      </SupportPortalContext.Provider>
    </MemoryRouter>,
  );
}
it('shows alerts for an old incidents link without an inbox view switch', async () => {
  mount('/alert-inbox?inboxView=INCIDENTS&incidentStatus=ACTIVE');
  expect(await screen.findByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Inbox views' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Incidents/ })).not.toBeInTheDocument();
  expect(getIncidents).not.toHaveBeenCalled();
  expect(getIncidentSummary).not.toHaveBeenCalled();
});
beforeEach(() => {
  vi.clearAllMocks();
  getInbox.mockResolvedValue({ items: [fuel, ticket] });
  acknowledgeItem.mockResolvedValue({ ...fuel, status: 'ACKNOWLEDGED' });
  acknowledgeSelected.mockResolvedValue({ requested: 2, acknowledged: 2 });
  getIncidents.mockResolvedValue({ items: [], pagination: { total: 0, page: 1, limit: 50 } });
  getIncidentSummary.mockResolvedValue({
    OPEN: 0,
    ACKNOWLEDGED: 0,
    MECHANIC_ASSIGNED: 0,
    RESOLVED: 0,
    total: 0,
    unpaired: 0,
  });
  // The account endpoint is not on prod yet; the inbox works without it.
  fleetViewService.getAccountsLinkState.mockRejectedValue(
    Object.assign(new Error('Not found'), { status: 404 }),
  );
});
describe('Alert Inbox integration', () => {
  it('keeps alert evidence in the modal and opens the exact support ticket', async () => {
    mount();
    fireEvent.click((await screen.findByText('Fuel loss', { selector: 'strong' })).closest('tr'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Review alert' })).not.toBeInTheDocument();
    expect(screen.getByText('18 litres lost')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close alert details' }));
    fireEvent.click(screen.getByText('Support waiting', { selector: 'strong' }).closest('tr'));
    fireEvent.click(screen.getByRole('button', { name: 'Open ticket' }));
    expect(openPortal).toHaveBeenCalledWith('ticket123');
  });
  it('filters alerts and displays evidence in an accessible dialog', async () => {
    mount();
    await screen.findByText('Fuel loss', { selector: 'strong' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search alerts' }), {
      target: { value: 'MH12' },
    });
    expect(screen.queryByText('#123')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Details' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Fuel loss', { selector: 'strong' }).closest('tr'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('18 litres lost')).toBeInTheDocument();
  });
  it('acknowledges a row without claiming source resolution', async () => {
    mount();
    await screen.findByText('Fuel loss', { selector: 'strong' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Mark as reviewed' })[0]);
    await waitFor(() =>
      expect(screen.queryByText('Fuel loss', { selector: 'strong' })).not.toBeInTheDocument(),
    );
    expect(acknowledgeItem).toHaveBeenCalledWith('fuel');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reviewed/ }));
    expect(screen.getByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText(/does not resolve the source issue/)).toBeInTheDocument();
  });
  it('explains the row action and lets a user mark reviewed after reading the details', async () => {
    mount();
    const subject = await screen.findByRole('button', {
      name: 'View details for MH12AB1234: Fuel loss',
    });
    const row = subject.closest('tr');
    expect(
      within(row).getByRole('button', { name: 'Mark as reviewed' }),
    ).toHaveAccessibleDescription(/Use after checking this alert/);
    fireEvent.click(subject);
    const dialog = await screen.findByRole('dialog');
    const review = within(dialog).getByRole('button', { name: 'Mark as reviewed' });
    expect(review).toHaveAccessibleDescription(/This does not resolve the issue/);
    let finish;
    acknowledgeItem.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    fireEvent.click(review);
    expect(within(dialog).getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(acknowledgeItem).toHaveBeenCalledTimes(1);
    expect(acknowledgeItem).toHaveBeenCalledWith('fuel');
    finish({ ...fuel, status: 'ACKNOWLEDGED' });
    await waitFor(() => expect(within(dialog).getByText('Reviewed')).toBeInTheDocument());
    expect(
      within(dialog).queryByRole('button', { name: 'Mark as reviewed' }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Fuel loss', { selector: 'strong' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reviewed/ }));
    expect(screen.getByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
  });
  it('keeps the details action available when marking reviewed fails', async () => {
    acknowledgeItem.mockRejectedValueOnce(new Error('Could not save review'));
    mount();
    fireEvent.click((await screen.findByText('Fuel loss', { selector: 'strong' })).closest('tr'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as reviewed' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Could not save review');
    expect(within(dialog).getByRole('button', { name: 'Mark as reviewed' })).toBeEnabled();
  });
  it('recovers from a failed load on retry', async () => {
    getInbox.mockRejectedValueOnce(new Error('Network unavailable'));
    mount();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Fuel loss', { selector: 'strong' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('retains an alert after acknowledgement fails', async () => {
    acknowledgeItem.mockRejectedValueOnce(new Error('Cannot acknowledge'));
    mount();
    await screen.findByText('Fuel loss', { selector: 'strong' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Mark as reviewed' })[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot acknowledge');
    expect(screen.getByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
  });
  it('shows a reconnect banner for a disconnected account', async () => {
    fleetViewService.getAccountsLinkState.mockResolvedValue({
      items: [
        {
          accountId: 'acc-1',
          vendor: 'FLEETEDGE',
          accountName: 'GNB Buxar Fleet',
          state: 'NEEDS_RELINK',
          lastDataAt: null,
          trucks: 4,
          action: { label: 'Reconnect', to: '/settings/fleetedge-accounts' },
        },
      ],
    });
    mount();
    expect(await screen.findByText(/account disconnected/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Reconnect' });
    expect(link.getAttribute('href')).toBe('/settings/fleetedge-accounts');
  });
  it('confirms the matching IDs before acknowledging them', async () => {
    mount();
    await screen.findByText('Fuel loss', { selector: 'strong' });
    fireEvent.click(screen.getByRole('button', { name: 'Mark 2 matching reviewed' }));
    expect(
      screen.getByText(
        'Mark these 2 matching alerts reviewed? Their source outcomes remain separate.',
      ),
    ).toBeInTheDocument();
    expect(acknowledgeSelected).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Mark matching reviewed' }));
    await waitFor(() => expect(acknowledgeSelected).toHaveBeenCalledWith(['fuel', 'ticket']));
  });
  it('shows no banner when the account endpoint is not deployed', async () => {
    mount();
    await screen.findByText('Fuel loss', { selector: 'strong' });
    expect(screen.queryByText(/account disconnected/)).not.toBeInTheDocument();
    expect(screen.queryByText(/link expires soon/)).not.toBeInTheDocument();
  });
});

it('opens a fuel-only inbox and can return to all alert topics', async () => {
  mount('/alert-inbox?inboxTopic=fuel');
  expect(await screen.findByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.queryByText('Support waiting', { selector: 'strong' })).not.toBeInTheDocument();
  expect(screen.getByText('Fuel reports · current inbox queue')).toBeInTheDocument();
  expect(
    screen.getByText(/including reports outside the Fuel Checks date range/),
  ).toBeInTheDocument();
  expect(screen.getByText('Open fuel reports')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Fuel report queue' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /matching reviewed/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show all alert topics' }));
  expect(await screen.findByText('Support waiting', { selector: 'strong' })).toBeInTheDocument();
});

it('shows the inbox without the introductory review guide', async () => {
  mount();
  await screen.findByText('Fuel loss', { selector: 'strong' });
  expect(screen.queryByRole('region', { name: 'How to use this page' })).not.toBeInTheDocument();
  expect(screen.queryByText('Start here to review fleet issues')).not.toBeInTheDocument();
  expect(screen.queryByText('Read the details')).not.toBeInTheDocument();
});

it('offers a keyboard-accessible subject control without a separate Details button', async () => {
  mount();
  const subject = await screen.findByRole('button', {
    name: 'View details for MH12AB1234: Fuel loss',
  });
  expect(subject.tagName).toBe('BUTTON');
  expect(screen.getByRole('columnheader', { name: 'Issue and next step' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Last reported' })).toBeInTheDocument();
  fireEvent.click(subject);
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
  expect(acknowledgeItem).not.toHaveBeenCalled();
});

it('shows bill checks and source updates directly in the details instead of opening another feed', async () => {
  getInbox.mockResolvedValueOnce({
    items: [
      {
        ...fuel,
        sources: [
          {
            ...fuel.sources[0],
            billCheck: { verdict: 'INCONCLUSIVE', reason: 'Not enough readings to compare.' },
            resolutionNote: 'Driver confirmation needed.',
          },
        ],
      },
    ],
  });
  mount();
  fireEvent.click((await screen.findByText('Fuel loss', { selector: 'strong' })).closest('tr'));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Refuel bill check: Bill can’t tell')).toBeInTheDocument();
  expect(within(dialog).getByText('Not enough readings to compare.')).toBeInTheDocument();
  expect(within(dialog).getByText('Driver confirmation needed.')).toBeInTheDocument();
  expect(within(dialog).queryByRole('link', { name: 'Review alert' })).not.toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Mark as reviewed' })).toBeInTheDocument();
});

it('shows normal horizontal topic tabs and a clear To review / Reviewed switch without nested tab bars', async () => {
  mount();
  const tablist = await screen.findByRole('tablist', { name: 'Alert types' });
  const tabs = within(tablist).getAllByRole('tab');
  expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  expect(tabs[0]).toHaveTextContent(/All alerts/);
  expect(within(tablist).queryByText(/urgent/)).not.toBeInTheDocument();
  expect(screen.getByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.getByText('Support waiting', { selector: 'strong' })).toBeInTheDocument();

  fireEvent.click(within(tablist).getByRole('tab', { name: /Drivers and support/ }));
  expect(screen.getByText('Support waiting', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.queryByText('Fuel loss', { selector: 'strong' })).toBeNull();

  const statusGroup = screen.getByRole('group', { name: 'Alert status' });
  const toReviewBtn = within(statusGroup).getByRole('button', { name: /To review/ });
  const reviewedBtn = within(statusGroup).getByRole('button', { name: /Reviewed/ });
  expect(toReviewBtn).toHaveAttribute('aria-pressed', 'true');
  expect(reviewedBtn).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(reviewedBtn);
  expect(reviewedBtn).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('No reviewed alerts')).toBeInTheDocument();
});

it('filters by priority in one click and uses prominent blue action buttons', async () => {
  mount();
  const priority = await screen.findByRole('group', { name: 'Priority' });
  const critical = within(priority).getByRole('button', { name: /Critical/ });
  expect(critical).toHaveTextContent('1');
  fireEvent.click(critical);
  expect(critical).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Fuel loss', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.queryByText('Support waiting', { selector: 'strong' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Refresh' })).toHaveClass('ai-btn-primary');
  expect(screen.getByRole('button', { name: 'Mark 1 matching reviewed' })).toHaveClass(
    'ai-btn-primary',
  );
});

it('uses shared cards for the alert summary', async () => {
  mount();
  const open = await screen.findByRole('group', { name: 'Open alerts' });
  expect(open).toHaveAttribute('data-slot', 'card');
  await waitFor(() => expect(open).toHaveTextContent('2'));
  expect(screen.getByRole('group', { name: 'Critical' })).toHaveAttribute('data-slot', 'card');
  expect(screen.getByRole('group', { name: 'Vehicles affected' })).toHaveTextContent('1');
});
