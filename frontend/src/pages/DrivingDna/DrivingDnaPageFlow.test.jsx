import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import DrivingDnaPage from './DrivingDnaPage';
import { DrivingDnaService } from './DrivingDnaService';
vi.mock('./DrivingDnaService', () => ({ DrivingDnaService: { getSubjects: vi.fn() } }));
vi.mock('./FairDnaPanel', () => ({
  default: ({ kind, subjectId, days, label }) => (
    <div>
      Comparison {kind} {subjectId} for {days} days {label}
    </div>
  ),
}));
vi.mock('./FairDnaList', () => ({
  default: ({ kind, days, onOpen }) => (
    <div>
      List of {kind} for {days} days
      <button type="button" onClick={() => onOpen('d1')}>
        Open d1
      </button>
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
  it('opens on the list, drills into one driver and comes back', async () => {
    show();
    expect(screen.getByText('List of driver for 30 days')).toBeInTheDocument();
    expect(DrivingDnaService.getSubjects).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Open d1' }));
    expect(await screen.findByText(/Comparison driver d1 for 30 days Asha/)).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('subject=d1');

    fireEvent.click(screen.getByRole('button', { name: '← All drivers' }));
    expect(screen.getByText('List of driver for 30 days')).toBeInTheDocument();
    expect(screen.getByTestId('url')).not.toHaveTextContent('subject=d1');
  });
  it('keeps the selected subject and window in the URL', async () => {
    show('/driving-dna?kind=driver&subject=d1&days=7');
    expect(await screen.findByText(/Comparison driver d1 for 7 days/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: '90' } });
    expect(screen.getByText(/Comparison driver d1 for 90 days/)).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('days=90');
    fireEvent.change(screen.getByLabelText('Compare'), { target: { value: 'vehicle' } });
    await waitFor(() =>
      expect(screen.getByText('List of vehicle for 90 days')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('url')).not.toHaveTextContent('subject=d1');
  });
  it('preserves the old vehicle scores in their own tab', async () => {
    show();
    fireEvent.click(screen.getByRole('tab', { name: 'Vehicle scores' }));
    expect(await screen.findByText('Vehicle score view')).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('view=vehicle-scores');
  });
});
