import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
const { getInbox, acknowledgeAll, branch, subscribe } = vi.hoisted(() => ({
  getInbox: vi.fn(),
  acknowledgeAll: vi.fn(),
  branch: { id: null },
  subscribe: vi.fn(() => () => {}),
}));
vi.mock('../contexts/BranchContext', () => ({ useActiveBranch: () => ({ branchId: branch.id }) }));
vi.mock('../contexts/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({ canAccess: () => true }),
}));
vi.mock('../lib/liveStream', () => ({ getLiveStream: () => ({ subscribe }) }));
vi.mock('../services/AlertInboxService', () => ({ getInbox, acknowledgeAll }));
vi.mock('react-toastify', () => ({ toast: { info: vi.fn() } }));
import { toast } from 'react-toastify';
import NotificationBell from './NotificationBell';
function Location() {
  return <output aria-label="Current location">{useLocation().pathname}</output>;
}
function renderBell() {
  return render(
    <MemoryRouter>
      <NotificationBell />
      <Location />
    </MemoryRouter>,
  );
}
const feed = (criticalCount = 0, openCount = criticalCount) => ({
  items: [],
  criticalCount,
  openCount,
});
beforeEach(() => {
  vi.clearAllMocks();
  branch.id = null;
  getInbox.mockResolvedValue(feed());
  acknowledgeAll.mockResolvedValue({ acknowledged: 2 });
});
it('uses the inbox count and offers only Alert', async () => {
  getInbox.mockResolvedValue(feed(124));
  renderBell();
  expect(await screen.findByText('124')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  const nav = await screen.findByRole('navigation', { name: 'Notifications' });
  expect(nav.querySelectorAll('button')).toHaveLength(1);
  expect(screen.queryByText(/Owner alert|Vehicle event history/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Alert Fleet issues to review' }));
  expect(screen.getByLabelText('Current location')).toHaveTextContent('/alert-inbox');
});
it('marks inbox items reviewed and refreshes the count', async () => {
  getInbox.mockResolvedValue(feed(2));
  renderBell();
  await screen.findByText('2');
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  getInbox.mockResolvedValue(feed());
  fireEvent.click(await screen.findByRole('button', { name: 'Mark all alerts reviewed' }));
  await waitFor(() => expect(acknowledgeAll).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.queryByText('2')).not.toBeInTheDocument());
});
it('keeps the count and shows review failures', async () => {
  getInbox.mockResolvedValue(feed(2));
  acknowledgeAll.mockRejectedValueOnce(new Error('failed'));
  renderBell();
  await screen.findByText('2');
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Mark all alerts reviewed' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not mark alerts reviewed');
  expect(screen.getByText('2')).toBeInTheDocument();
});
it('rereads grouped counts when a source event arrives', async () => {
  renderBell();
  await waitFor(() => expect(subscribe).toHaveBeenCalled());
  getInbox.mockResolvedValue(feed(1));
  await act(async () =>
    subscribe.mock.calls.at(-1)[1]([{ id: 'raw-source', severity: 'CRITICAL' }]),
  );
  expect(await screen.findByText('1')).toBeInTheDocument();
});
it('ignores a late response after switching branches', async () => {
  let finish;
  getInbox.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = renderBell();
  await waitFor(() => expect(getInbox).toHaveBeenCalledOnce());
  branch.id = 'other';
  view.rerender(
    <MemoryRouter>
      <NotificationBell />
      <Location />
    </MemoryRouter>,
  );
  await waitFor(() => expect(getInbox).toHaveBeenCalledTimes(2));
  await act(async () => finish(feed(124)));
  expect(screen.queryByText('124')).not.toBeInTheDocument();
});

it('notifies once for a new critical grouped item and ignores repeated source events', async () => {
  renderBell();
  await waitFor(() => expect(subscribe).toHaveBeenCalled());
  await waitFor(() => expect(getInbox).toHaveBeenCalled());
  getInbox.mockResolvedValue({
    ...feed(1),
    items: [
      {
        id: 'group',
        label: 'Check fuel',
        subjectLabel: 'WB11F8162',
        status: 'OPEN',
        severity: 'critical',
      },
    ],
  });
  await act(async () => subscribe.mock.calls.at(-1)[1]([{ id: 'source-1' }]));
  await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Check fuel — WB11F8162'));
  await act(async () => subscribe.mock.calls.at(-1)[1]([{ id: 'source-2' }]));
  expect(toast.info).toHaveBeenCalledOnce();
});
