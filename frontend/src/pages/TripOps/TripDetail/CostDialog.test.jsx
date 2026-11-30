import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import CostDialog from './CostDialog';
import TripOpsService from '../../../services/TripOpsService';

vi.mock('../../../services/TripOpsService', () => ({
  default: { listTags: vi.fn(), addTripCost: vi.fn(), updateTripCost: vi.fn() },
}));
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const cost = {
  _id: 'c1',
  rev: 2,
  amount: 500,
  expenseDate: '2026-11-03T00:00:00Z',
  tags: [{ path: 'COST/TOLL', label: 'Toll' }],
};
const keyOf = (call) => TripOpsService.updateTripCost.mock.calls[call][1].idempotencyKey;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  TripOpsService.listTags.mockResolvedValue({
    tags: [{ _id: 't1', path: 'COST/TOLL', label: 'Toll', domain: 'COST' }],
  });
});

it('sends the same Idempotency-Key when a save that timed out is pressed again', async () => {
  TripOpsService.updateTripCost
    .mockRejectedValueOnce(new Error('timeout of 15000ms exceeded'))
    .mockResolvedValueOnce({ cost: { _id: 'c1' } });
  const onSaved = vi.fn();
  render(<CostDialog tripKey="trip-key-1" cost={cost} onClose={vi.fn()} onSaved={onSaved} />);
  const save = await screen.findByRole('button', { name: 'Save cost' });
  fireEvent.click(save);
  await waitFor(() => expect(TripOpsService.updateTripCost).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save cost' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Save cost' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(keyOf(0)).toEqual(expect.any(String));
  expect(keyOf(1)).toBe(keyOf(0));
});
