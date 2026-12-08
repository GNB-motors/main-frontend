import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OwnerValueService from '../../services/OwnerValueService';

vi.mock('../../services/OwnerValueService', () => ({
  default: {
    getDigest: vi.fn(),
    getFuelEfficiency: vi.fn(),
  },
}));
vi.mock('./sections/NdCalendarCard.jsx', () => ({ default: () => <div>calendar</div> }));
vi.mock('./sections/NdRefuelCard.jsx', () => ({ default: () => <div>refuelling</div> }));

const DigestOwnerExtras = (await import('./DigestOwnerExtras')).default;
const mileage = (kmpl) => ({
  fleetKmpl: kmpl,
  vehicles: [{ registrationNumber: 'WB11A1111', model: 'Tata', kmpl }],
});
const show = (props = {}) =>
  render(
    <MemoryRouter>
      <DigestOwnerExtras {...props} />
    </MemoryRouter>,
  );

describe('DigestOwnerExtras', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    OwnerValueService.getDigest.mockResolvedValue({
      healthScore: { grade: 'B', score: 74 },
      fuelEfficiency: mileage(3.5),
      downtimeRisk: null,
      fleetCalendar: { vehicles: [] },
      refuellingToday: null,
    });
    OwnerValueService.getFuelEfficiency.mockImplementation(async ({ days }) =>
      mileage(days === 7 ? 4.2 : 4.8),
    );
  });

  it('opens on today’s full mileage list without health or fleet summary statistics', async () => {
    show();
    expect(await screen.findByText('3.5 km/L')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('WB11A1111')).toBeInTheDocument();
    expect(screen.queryByText('Grade B')).not.toBeInTheDocument();
    expect(screen.queryByText('74/100')).not.toBeInTheDocument();
    expect(screen.queryByText('Fleet mileage')).not.toBeInTheDocument();
    expect(screen.queryByText(/trucks measured/)).not.toBeInTheDocument();
    expect(screen.getByText('calendar')).toBeTruthy();
    expect(screen.getByText('refuelling')).toBeTruthy();
    expect(OwnerValueService.getDigest).toHaveBeenCalledWith(
      expect.objectContaining({ efficiencyDays: 1 }),
      expect.any(AbortSignal),
    );
    expect(OwnerValueService.getFuelEfficiency).not.toHaveBeenCalled();
  });

  it('loads each selected period without refetching the other digest sections', async () => {
    show();
    await screen.findByText('3.5 km/L');
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    expect(await screen.findByText('4.2 km/L')).toBeInTheDocument();
    expect(OwnerValueService.getFuelEfficiency).toHaveBeenLastCalledWith(
      { days: 7 },
      expect.any(AbortSignal),
    );
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(await screen.findByText('4.8 km/L')).toBeInTheDocument();
    expect(OwnerValueService.getFuelEfficiency).toHaveBeenLastCalledWith(
      { days: 30 },
      expect.any(AbortSignal),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(await screen.findByText('3.5 km/L')).toBeInTheDocument();
    expect(OwnerValueService.getDigest).toHaveBeenCalledTimes(1);
    expect(OwnerValueService.getFuelEfficiency).toHaveBeenCalledTimes(2);
  });

  it('does not show another period’s readings while the selected request is pending or fails', async () => {
    OwnerValueService.getFuelEfficiency.mockImplementationOnce(() => new Promise(() => {}));
    show();
    await screen.findByText('3.5 km/L');
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    expect(await screen.findByText('Loading mileage…')).toBeInTheDocument();
    expect(screen.queryByText('3.5 km/L')).not.toBeInTheDocument();
    OwnerValueService.getFuelEfficiency.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(await screen.findByText('Mileage is not available.')).toBeInTheDocument();
    expect(screen.getByText('calendar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('4.8 km/L')).toBeInTheDocument();
  });

  it('refreshes the selected period along with the page refresh', async () => {
    const { rerender } = show();
    await screen.findByText('3.5 km/L');
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await screen.findByText('4.2 km/L');
    rerender(
      <MemoryRouter>
        <DigestOwnerExtras refreshTick={1} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(OwnerValueService.getFuelEfficiency).toHaveBeenCalledTimes(2));
    expect(OwnerValueService.getDigest).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
  });
});
