import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PapersApi from './PapersService';
import BranchService from '../../services/branchService';
import PapersPage from './PapersPage';

vi.mock('./PapersService', () => ({
  default: {
    board: vi.fn(),
    history: vi.fn(),
    runAction: vi.fn(),
  },
}));

vi.mock('../../services/branchService', () => ({
  default: { listBranches: vi.fn() },
}));

const paper = (over = {}) => ({
  id: 'p1',
  kind: 'ETP_EXPIRY',
  state: 'AT_RISK',
  rung: 1,
  deadlineAt: new Date(Date.now() + 45 * 60000).toISOString(),
  vehicleReg: 'WB11A1234',
  loadId: 'L1',
  number: 'MINE-1',
  label: 'Mineral',
  eta: { status: 'UNKNOWN', p50At: null, p90At: null, reason: '' },
  autopilot: { started: false, reason: 'No portal login yet' },
  actions: [],
  why: 'The truck is 40 km behind',
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <PapersPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  BranchService.listBranches.mockResolvedValue([{ _id: 'b1', name: 'Kolkata' }]);
  PapersApi.board.mockResolvedValue({ items: [], counts: {}, asOf: null });
  PapersApi.history.mockResolvedValue({ events: [] });
  PapersApi.runAction.mockResolvedValue({ status: 'OK', message: 'Done.' });
});

describe('PapersPage', () => {
  it('shows the paper that will not make it, with the truck and the reason', async () => {
    PapersApi.board.mockResolvedValue({
      items: [paper()],
      counts: { AT_RISK: 1, ON_TRACK: 0, EXPIRED: 0, ACTED: 0 },
      asOf: null,
    });
    renderPage();

    expect(await screen.findByText('Will not make it')).toBeInTheDocument();
    expect(screen.getByText(/WB11A1234/)).toBeInTheDocument();
    expect(screen.getByText('The truck is 40 km behind')).toBeInTheDocument();
    expect(screen.getByText(/1 will not make it/)).toBeInTheDocument();
  });

  it('says nothing needs you when the board is empty', async () => {
    renderPage();
    expect(await screen.findByText('Nothing needs you')).toBeInTheDocument();
  });

  it('opens the history of a paper when its countdown is clicked', async () => {
    PapersApi.board.mockResolvedValue({ items: [paper()], counts: {}, asOf: null });
    PapersApi.history.mockResolvedValue({
      events: [
        {
          at: '2026-12-05T09:00:00Z',
          type: 'RUNG',
          rung: 1,
          channel: 'OWNER',
          text: 'The owner was rung',
        },
      ],
    });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Open the history/ }));
    await waitFor(() => expect(PapersApi.history).toHaveBeenCalledWith('p1', expect.anything()));
    expect(await screen.findByText(/Rung sent/)).toBeInTheDocument();
  });

  it('asks for a reason before a bill is rejected, and sends the reason', async () => {
    PapersApi.board.mockResolvedValue({
      items: [
        paper({
          actions: [
            { code: 'REJECT_EWB', label: 'Reject', method: 'POST', path: '/gst/ewbs/e1/reject', url: '' },
          ],
        }),
      ],
      counts: {},
      asOf: null,
    });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));

    const confirm = await screen.findByRole('button', { name: 'Reject the bill' });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'short-loaded' } });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);

    await waitFor(() => expect(PapersApi.runAction).toHaveBeenCalled());
    expect(PapersApi.runAction).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'REJECT_EWB' }),
      { reason: 'short-loaded' },
    );
  });
});
