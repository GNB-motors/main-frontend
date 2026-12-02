import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import FairDnaPanel from './FairDnaPanel';
import { DrivingDnaService } from './DrivingDnaService';
import { reportMetric } from '../../services/LearningService';
vi.mock('./DrivingDnaService', () => ({ DrivingDnaService: { getFairReport: vi.fn() } }));
vi.mock('../../services/LearningService', () => ({ reportMetric: vi.fn() }));
const report = {
  kind: 'driver',
  id: 'd1',
  from: '2026-11-02T00:00:00Z',
  to: '2026-12-02T00:00:00Z',
  totalKm: 500,
  notes: [],
  cells: [],
  metrics: [
    {
      key: 'overspeed',
      label: 'Overspeed',
      unit: 'events per 100 km',
      observed: 10,
      expected: 5,
      exposure: 500,
      exposureUnit: 'km',
      n: 12,
      observedPer100Km: 2,
      expectedPer100Km: 1,
      ratio: 1.4,
      interval: [1.1, 1.7],
      grade: 'WORSE',
    },
    {
      key: 'pace',
      label: 'Pace',
      unit: 's per km',
      observed: null,
      expected: null,
      exposure: 0,
      n: 0,
      ratio: null,
      interval: null,
      grade: null,
      reason: 'not enough driving',
    },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  DrivingDnaService.getFairReport.mockResolvedValue(report);
  reportMetric.mockResolvedValue({ dispute: { _id: 'r1' } });
});
describe('Fair driving comparison', () => {
  it('shows the backend range and result, without scoring unavailable measures', async () => {
    render(<FairDnaPanel kind="driver" subjectId="d1" />);
    expect(await screen.findByText('Worse than expected')).toBeInTheDocument();
    expect(screen.getByText('1.1× – 1.7×')).toBeInTheDocument();
    const row = screen.getByText('Pace').closest('tr');
    expect(within(row).getByText('not enough driving')).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    expect(within(row).getAllByText('—')).toHaveLength(3);
  });
  it('reports the displayed rate rather than the raw event total', async () => {
    render(<FairDnaPanel kind="driver" subjectId="d1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Report a problem with Overspeed' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() =>
      expect(reportMetric).toHaveBeenCalledWith(
        expect.objectContaining({
          subjectType: 'DRIVER',
          subjectId: 'd1',
          metric: 'FAIR_DNA_OVERSPEED',
          shownValue: 2,
        }),
        expect.anything(),
      ),
    );
  });
  it('lists what the trucks cannot measure apart, and folds the data notes', async () => {
    DrivingDnaService.getFairReport.mockResolvedValue({
      ...report,
      metrics: [
        ...report.metrics,
        {
          key: 'clutchSlip',
          label: 'Clutch slip',
          availability: 'NOT_AVAILABLE',
          reason: 'needs readings ≤5 s apart',
          grade: null,
        },
      ],
      notes: ['no vehicle record for NA', 'no vehicle record for NA', 'no vehicle record for TEMP'],
    });
    render(<FairDnaPanel kind="driver" subjectId="d1" />);
    await screen.findByText('Worse than expected');

    expect(screen.getByText('Clutch slip').closest('tr')).toBeNull();
    expect(screen.getByText('Not measured yet')).toBeInTheDocument();
    expect(screen.getByText('Needs readings ≤5 s apart.')).toBeInTheDocument();
    expect(screen.getByText('Data notes (1)')).toBeInTheDocument();
    expect(screen.getByText('NA, TEMP')).toBeInTheDocument();
  });
  it('changes the API subject when a different truck is opened', async () => {
    const page = render(<FairDnaPanel kind="vehicle" subjectId="v1" />);
    await screen.findByText('Worse than expected');
    page.rerender(<FairDnaPanel kind="vehicle" subjectId="v2" />);
    await waitFor(() =>
      expect(DrivingDnaService.getFairReport).toHaveBeenLastCalledWith(
        'vehicle',
        'v2',
        expect.objectContaining({ from: expect.any(String), to: expect.any(String) }),
        expect.any(AbortSignal),
      ),
    );
  });
});
