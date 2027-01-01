import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AlertBadge from './AlertBadge';
import { acknowledgeItem } from '../../services/AlertInboxService';

vi.mock('../../services/AlertInboxService', () => ({
  acknowledgeItem: vi.fn(),
  acknowledgeAll: vi.fn(),
  getInbox: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

const earlier = Array.from({ length: 20 }, (_, i) => ({
  at: new Date(Date.UTC(2026, 11, 25 - (i % 17), 3, i)).toISOString(),
  text: `Earlier report ${i + 1}`,
}));
const gauge = {
  id: 'item-1',
  title: 'Fuel gauge to check',
  severity: 'WARNING',
  vehicleNumber: 'WB01ZZ0001',
  what: 'The gauge went from 57 L to 38 L.',
  todo: 'Have the fuel gauge and its wiring checked.',
  at: '2026-12-26T02:18:00Z',
  reportCount: 21,
  since: '2026-12-08T02:00:00Z',
  earlier,
};

function openBox(alerts = [gauge]) {
  render(
    <MemoryRouter>
      <AlertBadge alerts={alerts} registrationNumber="WB01ZZ0001" showLabel />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: /View 1 unacknowledged alert/ }));
  return screen.getByRole('dialog');
}

it('21 reports are one headline, one line, one thing to do', () => {
  const box = openBox();
  expect(within(box).getByText('Fuel gauge to check')).toBeInTheDocument();
  expect(within(box).getByText('The gauge went from 57 L to 38 L.')).toBeInTheDocument();
  expect(within(box).getByText(/Have the fuel gauge and its wiring checked/)).toBeInTheDocument();
  expect(within(box).getByText(/21 reports since 8 Dec/)).toBeInTheDocument();
  expect(within(box).queryByText(/Earlier report/)).toBeNull();
  // The fault is weeks old, so the box does not claim a time window.
  expect(within(box).queryByText(/last 24 hours/)).toBeNull();
});

it('shows the earlier reports on request', () => {
  const box = openBox();
  const toggle = within(box).getByRole('button', { name: 'Show earlier (20)' });
  fireEvent.click(toggle);
  expect(within(box).getAllByText(/Earlier report/)).toHaveLength(20);
  fireEvent.click(within(box).getByRole('button', { name: 'Hide earlier' }));
  expect(within(box).queryByText(/Earlier report/)).toBeNull();
});

it('acknowledges the alert from the box, and says when that failed', async () => {
  acknowledgeItem.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({});
  const box = openBox();
  fireEvent.click(within(box).getByRole('button', { name: 'Acknowledge' }));
  expect(await within(box).findByRole('alert')).toHaveTextContent('Could not save. Try again.');
  fireEvent.click(within(box).getByRole('button', { name: 'Acknowledge' }));
  await waitFor(() =>
    expect(within(box).getByRole('button', { name: 'Acknowledged' })).toBeDisabled(),
  );
  expect(acknowledgeItem).toHaveBeenCalledWith('item-1');
});
