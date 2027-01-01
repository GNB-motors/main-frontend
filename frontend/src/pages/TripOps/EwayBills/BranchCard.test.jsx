import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import TripOpsService from '../../../services/TripOpsService';
import BranchCard from './BranchCard';

vi.mock('react-toastify', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));
vi.mock('../../../services/TripOpsService', () => ({
  default: { syncGstBranch: vi.fn(), gstBranchStatus: vi.fn() },
}));

const previousAttempt = '2026-12-29T06:00:00Z';
const branch = {
  _id: 'b1',
  name: 'Durgapur',
  setup: { state: 'READY' },
  sync: { status: 'AUTH_FAILED', lastAttemptAt: previousAttempt },
  canSync: true,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  TripOpsService.syncGstBranch.mockResolvedValue({ running: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function startPull(onSynced = vi.fn()) {
  const view = render(
    <MemoryRouter>
      <BranchCard branch={branch} onSynced={onSynced} />
    </MemoryRouter>,
  );
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
  });
  return { ...view, onSynced };
}

it('retries a failed read and ignores the previous attempt until a new failure is recorded', async () => {
  TripOpsService.gstBranchStatus
    .mockRejectedValueOnce(new Error('Temporary network failure'))
    .mockResolvedValueOnce({ branch })
    .mockResolvedValueOnce({
      branch: { ...branch, sync: { status: 'AUTH_FAILED', lastAttemptAt: '2026-12-30T06:00:00Z' } },
    });
  const { onSynced } = await startPull();
  expect(screen.getByRole('button', { name: 'Pulling…' })).toBeDisabled();
  expect(screen.getByText('Still pulling')).toBeInTheDocument();
  for (let i = 0; i < 2; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(onSynced).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Pulling…' })).toBeDisabled();
  }
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(onSynced).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('button', { name: 'Sync now' })).toBeEnabled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20000);
  });
  expect(TripOpsService.gstBranchStatus).toHaveBeenCalledTimes(3);
  expect(TripOpsService.syncGstBranch).toHaveBeenCalledTimes(1);
});

it('aborts a status read on unmount and ignores its late result', async () => {
  let finishRead;
  TripOpsService.gstBranchStatus.mockImplementation(
    () =>
      new Promise((resolve) => {
        finishRead = resolve;
      }),
  );
  const { unmount, onSynced } = await startPull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  const [, signal] = TripOpsService.gstBranchStatus.mock.calls[0];
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => {
    finishRead({
      branch: { ...branch, sync: { status: 'OK', lastAttemptAt: '2026-12-30T06:00:00Z' } },
    });
    await vi.advanceTimersByTimeAsync(20000);
  });
  expect(onSynced).toHaveBeenCalledTimes(1);
  expect(TripOpsService.gstBranchStatus).toHaveBeenCalledTimes(1);
});

it('cancels a scheduled status check when the card unmounts', async () => {
  const { unmount } = await startPull();
  unmount();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20000);
  });
  expect(TripOpsService.gstBranchStatus).not.toHaveBeenCalled();
});
