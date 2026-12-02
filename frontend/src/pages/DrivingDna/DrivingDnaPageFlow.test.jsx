import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import DrivingDnaPage from './DrivingDnaPage';
import { DrivingDnaService } from './DrivingDnaService';
vi.mock('./DrivingDnaService', () => ({ DrivingDnaService: { getSubjects: vi.fn() } }));
vi.mock('./FairDnaPanel', () => ({
  default: ({ kind, subjectId, days }) => (
    <div>
      Comparison {kind} {subjectId} for {days} days
    </div>
  ),
}));
vi.mock('./VehicleScores', () => ({ default: () => <div>Vehicle score view</div> }));
function Location() {
  return <span data-testid="url">{useLocation().search}</span>;
}
const show = (path = '/driving-dna') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <DrivingDnaPage />
      <Location />
    </MemoryRouter>,
  );
beforeEach(() => {
  vi.clearAllMocks();
  DrivingDnaService.getSubjects.mockResolvedValue([{ id: 'd1', name: 'Asha' }]);
});
describe('Driving DNA navigation', () => {
  it('opens a shareable fair-comparison view and keeps the selected subject and window in the URL', async () => {
    show('/driving-dna?kind=driver&subject=d1&days=7');
    expect(await screen.findByText('Comparison driver d1 for 7 days')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: '90' } });
    expect(screen.getByText('Comparison driver d1 for 90 days')).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('days=90');
    fireEvent.change(screen.getByLabelText('Compare'), { target: { value: 'vehicle' } });
    await waitFor(() =>
      expect(DrivingDnaService.getSubjects).toHaveBeenLastCalledWith(
        'vehicle',
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByText('Choose a driver or truck to compare')).toBeInTheDocument();
    expect(screen.getByTestId('url')).not.toHaveTextContent('subject=d1');
  });
  it('preserves the old vehicle scores in their own tab', async () => {
    show();
    fireEvent.click(screen.getByRole('tab', { name: 'Vehicle scores' }));
    expect(await screen.findByText('Vehicle score view')).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('view=vehicle-scores');
  });
});
