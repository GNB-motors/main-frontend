import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TruckDaysDrawer from './TruckDaysDrawer';
import apiClient from '../../../utils/axiosConfig';

vi.mock('../../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));

// The labels leave the year out only for this year, so the clock is held in 2026.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-06T12:00:00Z') }));
afterEach(() => vi.useRealTimers());

const range = { from: '2026-12-01', to: '2026-12-05' };
const plate = 'WB01ZZ0001';
const body = {
  status: 'success',
  data: {
    window: { from: '2026-11-30T18:30:00.000Z', to: '2026-12-05T18:29:59.999Z' },
    total: { registrationNumber: plate, distanceKm: 700, silentKm: 300, fuelL: 200, kmPerL: 3.1 },
    days: [
      {
        date: '2026-12-05',
        hasData: true,
        distanceKm: 400,
        distanceSource: 'ODOMETER',
        silentKm: 300,
        silentFrom: '2026-12-02T10:00:00.000Z',
        silentSource: 'ODOMETER',
        fuelL: 130,
        fuelState: 'OK',
        kmPerL: 3.08,
      },
      { date: '2026-12-04', hasData: false, reason: 'LOGIN_EXPIRED' },
      { date: '2026-12-03', hasData: false, reason: 'STOPPED_TOGETHER', otherTrucks: 6 },
      {
        date: '2026-12-02',
        hasData: true,
        distanceKm: 300,
        distanceSource: 'GPS',
        fuelState: 'MISSING',
      },
      { date: '2026-12-01', hasData: false, reason: 'PARKED' },
    ],
  },
};
const open = (props = {}) =>
  render(
    <TruckDaysDrawer
      truck={{ registrationNumber: plate }}
      range={range}
      onClose={vi.fn()}
      {...props}
    />,
  );

beforeEach(() => {
  vi.clearAllMocks();
  apiClient.get.mockResolvedValue({ data: body });
});

describe('TruckDaysDrawer', () => {
  it('lists every day, the empty ones with a reason and a dash instead of 0', async () => {
    open();
    const empty = await screen.findByText('The login to the GPS provider had expired');
    expect(within(empty.closest('tr')).getAllByText('—')).toHaveLength(3);
    expect(screen.getByText(/Stopped on the same day as 6 other trucks/)).toBeInTheDocument();
    expect(screen.getByText(/\+300 km since 2 Dec, 15:30/)).toBeInTheDocument();
    expect(screen.getByText('≈ 300')).toBeInTheDocument();
    expect(screen.getByText(/no data on 3 days/)).toBeInTheDocument();
    expect(screen.queryByText('0')).toBeNull();
    const [url, options] = apiClient.get.mock.calls[0];
    expect(url).toBe('/api/fleet-view/mileage/telematics/days');
    expect(options.params).toEqual({
      vehicle: plate,
      from: '2026-11-30T18:30:00.000Z',
      to: '2026-12-05T18:29:59.999Z',
    });
  });

  it('leaves the diesel columns out for a box that never sends diesel, and says what it sends', async () => {
    apiClient.get.mockResolvedValue({
      data: {
        data: {
          total: { registrationNumber: plate, distanceKm: 47, distanceSource: 'GPS' },
          days: [{ date: '2026-12-02', hasData: true, distanceKm: 47, distanceSource: 'GPS' }],
        },
      },
    });
    open({
      truck: {
        registrationNumber: plate,
        signals: {
          position: 'OK',
          speed: 'OK',
          odometer: 'NEVER_SENT',
          fuel: 'NEVER_SENT',
          def: 'NEVER_SENT',
        },
      },
      onOpenExpected: vi.fn(),
    });
    expect(await screen.findByText('≈ 47')).toBeInTheDocument();
    expect(screen.getByText('This GPS box sends location and speed only.')).toBeInTheDocument();
    expect(screen.queryByText('Diesel, L')).toBeNull();
    expect(screen.queryByText(/used vs expected/)).toBeNull();
  });

  it('opens used vs expected for this truck', async () => {
    const onOpenExpected = vi.fn();
    open({ onOpenExpected });
    fireEvent.click(await screen.findByRole('button', { name: /Diesel used vs expected/ }));
    expect(onOpenExpected).toHaveBeenCalledWith(plate);
  });

  it('says the list is not there yet on an older backend, and offers a retry on a failure', async () => {
    apiClient.get.mockRejectedValue(Object.assign(new Error('not found'), { status: 404 }));
    const { unmount } = open();
    expect(await screen.findByText('Not available yet')).toBeInTheDocument();
    unmount();
    apiClient.get.mockRejectedValue(Object.assign(new Error('boom'), { status: 500 }));
    open();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('reads nothing while no truck is picked', () => {
    open({ truck: null });
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
