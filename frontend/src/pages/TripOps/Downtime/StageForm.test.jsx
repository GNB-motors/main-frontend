import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TripOpsService from '../../../services/TripOpsService';
import StageForm from './StageForm';

vi.mock('../../../services/TripOpsService', () => ({
  default: {
    listTags: vi.fn(),
    setDowntimeStage: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  TripOpsService.listTags.mockResolvedValue({
    tags: [{ _id: 't-parts', path: 'DOWNTIME_WAIT/PARTS', label: 'Parts', depth: 1 }],
  });
  TripOpsService.setDowntimeStage.mockResolvedValue({ episode: { _id: 'e1', rev: 4 } });
});

it('sends the stage with the episode’s rev, and asks what a waiting truck waits for', async () => {
  const onDone = vi.fn();
  render(
    <StageForm episode={{ _id: 'e1', rev: 3, currentStage: 'AT_WORKSHOP' }} onDone={onDone} />,
  );
  fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'WAITING' } });
  const reason = await screen.findByLabelText('Waiting for what?');
  await waitFor(() => expect(reason).not.toBeDisabled());
  fireEvent.change(reason, { target: { value: 'DOWNTIME_WAIT/PARTS' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save stage' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  const [payload] = TripOpsService.setDowntimeStage.mock.calls[0];
  expect(payload).toMatchObject({
    id: 'e1',
    rev: 3,
    stage: 'WAITING',
    waitReason: { tagId: 't-parts', path: 'DOWNTIME_WAIT/PARTS' },
  });
  expect(typeof payload.at).toBe('string');
});

it('shows the conflict and reloads when someone else changed the episode first', async () => {
  const onDone = vi.fn();
  TripOpsService.setDowntimeStage.mockRejectedValue({
    status: 409,
    body: { data: { current: { rev: 5 } } },
  });
  render(<StageForm episode={{ _id: 'e1', rev: 3, currentStage: 'REPAIRING' }} onDone={onDone} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save stage' }));
  expect(await screen.findByText(/Someone else changed this first/)).toBeInTheDocument();
  expect(onDone).toHaveBeenCalled();
});
