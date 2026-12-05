import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BreakdownReview from './BreakdownReview';
import TripOpsService from '../../../services/TripOpsService';
import { DrivingDnaService } from '../../DrivingDna/DrivingDnaService';
const state = vi.hoisted(() => ({ role: 'OWNER' }));
vi.mock('../../../utils/session', async (original) => ({
  ...(await original()),
  getUserRole: () => state.role,
}));
vi.mock('../../../services/TripOpsService', () => ({
  default: { breakdownEvidence: vi.fn(), saveBreakdownVerdict: vi.fn() },
}));
vi.mock('../../DrivingDna/DrivingDnaService', () => ({
  DrivingDnaService: { getSubjects: vi.fn() },
}));
const card = {
  episodeId: 'e1',
  asOf: '2026-12-02T10:00:00Z',
  shares: null,
  sharesReason: 'needs 20 owner verdicts',
  components: [
    {
      component: 'CLUTCH',
      label: 'Clutch',
      window: null,
      windowReason: 'no repair date',
      km: { total: 0, drivers: [] },
      evidence: [],
      wear: null,
      wearReason: 'needs 5 repairs',
      maintenanceLapse: null,
      maintenanceLapseReason: 'no service schedule',
    },
    {
      component: 'ENGINE',
      label: 'Engine',
      window: null,
      km: { total: 10, drivers: [] },
      evidence: [],
      wear: null,
    },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  state.role = 'OWNER';
  TripOpsService.breakdownEvidence.mockResolvedValue(card);
  DrivingDnaService.getSubjects.mockResolvedValue([{ id: 'd1', name: 'Asha' }]);
  TripOpsService.saveBreakdownVerdict.mockResolvedValue({
    verdict: { component: 'CLUTCH', verdict: 'DRIVER', driverId: 'd1' },
  });
});
describe('Breakdown evidence and owner verdict', () => {
  it('says why wear and responsibility are unknown, and lets a manager read without judging', async () => {
    state.role = 'MANAGER';
    render(<BreakdownReview episodeId="e1" />);
    expect(await screen.findByText('needs 5 repairs')).toBeInTheDocument();
    expect(screen.getByText('needs 20 owner verdicts')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save verdict' })).not.toBeInTheDocument();
    expect(screen.getByText(/Only the organisation’s owner/)).toBeInTheDocument();
  });
  it('requires a named driver for a driver verdict and sends the correct part with an idempotency key', async () => {
    render(<BreakdownReview episodeId="e1" />);
    await screen.findByRole('button', { name: 'Save verdict' });
    fireEvent.change(screen.getByLabelText('What contributed?'), { target: { value: 'DRIVER' } });
    expect(screen.getByRole('button', { name: 'Save verdict' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Driver for verdict'), { target: { value: 'd1' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Checked the repair history' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save verdict' }));
    await waitFor(() =>
      expect(TripOpsService.saveBreakdownVerdict).toHaveBeenCalledWith(
        {
          id: 'e1',
          component: 'CLUTCH',
          verdict: 'DRIVER',
          driverId: 'd1',
          note: 'Checked the repair history',
        },
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Verdict saved');
  });
  it('retains the owner note after failure and reuses the same key on an unchanged retry', async () => {
    TripOpsService.saveBreakdownVerdict.mockRejectedValueOnce({ status: 500 });
    render(<BreakdownReview episodeId="e1" />);
    await screen.findByRole('textbox');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Please verify' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save verdict' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('textbox')).toHaveValue('Please verify');
    const key = TripOpsService.saveBreakdownVerdict.mock.calls[0][1].idempotencyKey;
    fireEvent.click(screen.getByRole('button', { name: 'Save verdict' }));
    await waitFor(() => expect(TripOpsService.saveBreakdownVerdict).toHaveBeenCalledTimes(2));
    expect(TripOpsService.saveBreakdownVerdict.mock.calls[1][1].idempotencyKey).toBe(key);
  });
});
