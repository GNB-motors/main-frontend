import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MetricDisputeButton from './MetricDisputeButton';
import { reportMetric } from '../../services/LearningService';
vi.mock('../../services/LearningService', () => ({ reportMetric: vi.fn() }));
const props = {
  subjectType: 'TRIP',
  subjectId: 'trip-1',
  metric: 'TRIP_DISTANCE_KM',
  label: 'Trip distance',
  value: 0,
  unit: 'km',
  shownAt: '2026-12-02T10:00:00Z',
};
beforeEach(() => {
  vi.clearAllMocks();
  reportMetric.mockResolvedValue({ dispute: { _id: 'report-1' } });
});
describe('Metric reports', () => {
  it('reports a measured zero, with the original subject and number even after a refresh', async () => {
    const page = render(<MetricDisputeButton {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report a problem with Trip distance' }));
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'The loaded trip is missing' },
    });
    page.rerender(<MetricDisputeButton {...props} subjectId="trip-2" value={99} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() =>
      expect(reportMetric).toHaveBeenCalledWith(
        {
          subjectType: 'TRIP',
          subjectId: 'trip-1',
          metric: 'TRIP_DISTANCE_KM',
          shownValue: 0,
          shownAt: props.shownAt,
          note: 'The loaded trip is missing',
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    expect(screen.queryByText('Reported for review')).not.toBeInTheDocument();
  });
  it('does not offer to report a missing measurement', () => {
    render(<MetricDisputeButton {...props} value={null} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('keeps the number and note available after a failed save', async () => {
    reportMetric.mockRejectedValueOnce({ status: 500 });
    render(<MetricDisputeButton {...props} />);
    fireEvent.click(screen.getByRole('button'));
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Please check' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('textbox')).toHaveValue('Please check');
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByText('Reported for review')).toBeInTheDocument();
    expect(reportMetric).toHaveBeenCalledTimes(2);
  });
  it('keeps an open snapshot when its latest measurement temporarily disappears', async () => {
    const page = render(<MetricDisputeButton {...props} />);
    fireEvent.click(screen.getByRole('button'));
    await screen.findByRole('dialog');
    page.rerender(<MetricDisputeButton {...props} value={null} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() =>
      expect(reportMetric).toHaveBeenCalledWith(
        expect.objectContaining({ shownValue: 0 }),
        expect.anything(),
      ),
    );
  });
});
