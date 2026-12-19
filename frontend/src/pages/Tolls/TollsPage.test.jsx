import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../utils/axiosConfig';
import TollsPage from './TollsPage';

// Exercise the real API client adapter and page together: the original defect
// was a mismatch between the backend envelope and the rendered table.
vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));

const ok = (data) => Promise.resolve({ data: { status: 'success', data } });
const tariff = {
  sourceKey: 'nhai:123',
  name: 'Test Published Plaza',
  state: 'West Bengal',
  rates: {
    car_single: 100,
    bus_single: 200,
    multiaxle_single: 300,
    axle_4_6_single: 400,
    axle_7_plus_single: 0,
  },
};
const pass = {
  _id: 'pass-1',
  registrationNumber: 'WB00TEST01',
  plazaName: 'Trip Gate',
  direction: 'RETURN',
  crossedAt: '2026-12-10T10:00:00Z',
  amountInr: 500,
  unreconciledEstimate: true,
};
const vehicle = {
  vehicleId: 'vehicle-1',
  registrationNumber: 'WB00TEST01',
  charges: 2,
  knownInr: 500,
  unknownPasses: 1,
  complete: false,
  unreconciledEstimates: 2,
};
const driver = {
  driverId: 'driver-1',
  driverName: 'Test Driver',
  trips: 1,
  charges: 2,
  knownInr: 500,
  unknownPasses: 1,
  complete: false,
  unreconciledEstimates: 2,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-20T10:00:00Z'));
  vi.clearAllMocks();
  apiClient.get.mockImplementation((url) => {
    if (url === '/api/toll-data/rates')
      return ok({ records: [tariff], total: 1701, page: 1, limit: 100 });
    if (url === '/api/tolls/ledger/crossings')
      return ok({
        rows: [pass, { ...pass, _id: 'pass-2', plazaName: 'Unknown Gate', amountInr: null }],
        total: 2,
        page: 1,
        limit: 100,
      });
    if (url === '/api/tolls/ledger/report') return ok({ vehicles: [vehicle], drivers: [driver] });
    return Promise.reject(new Error(`Unexpected API ${url}`));
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Tolls reads populated collections', () => {
  it('renders imported tariff records and allows browsing beyond the first page', async () => {
    render(<TollsPage />);
    expect(await screen.findByText('Test Published Plaza')).toBeInTheDocument();
    expect(screen.getByText('₹400')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–1 of 1701')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'confirm' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Toll month')).not.toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
    apiClient.get.mockImplementation(() =>
      ok({
        records: [{ ...tariff, sourceKey: 'nhai:456', name: 'Next Page Plaza' }],
        total: 1701,
        page: 2,
        limit: 100,
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Next Page Plaza')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenLastCalledWith(
      '/api/toll-data/rates',
      expect.objectContaining({ params: { page: 2, limit: 100 } }),
    );
  });

  it('renders trip crossing names, directions and unknown amounts without relying on legacy plazas', async () => {
    render(<TollsPage />);
    await screen.findByText('Test Published Plaza');
    fireEvent.click(screen.getByRole('button', { name: 'Crossings' }));
    expect(await screen.findByText('Trip Gate')).toBeInTheDocument();
    const row = screen.getByText('Unknown Gate').closest('tr');
    expect(within(row).getByText('unknown')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.getAllByText('Return')).toHaveLength(2);
    expect(apiClient.get).toHaveBeenLastCalledWith(
      '/api/tolls/ledger/crossings',
      expect.objectContaining({ params: { month: '2026-12', limit: 100 } }),
    );
  });

  it('shows reconciled ledger totals and driver attribution using the actual response fields', async () => {
    render(<TollsPage />);
    await screen.findByText('Test Published Plaza');
    fireEvent.click(screen.getByRole('button', { name: 'Vehicle report' }));
    expect(await screen.findByText('WB00TEST01')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.getByText(/1 real pass on 1 vehicle/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Driver ranking' }));
    expect(await screen.findByText('Test Driver')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.queryByText(/lane normal/)).not.toBeInTheDocument();
  });

  it('keeps crossings accessible when the tariff request fails and does not show a false empty state', async () => {
    const fallback = apiClient.get.getMockImplementation();
    apiClient.get.mockImplementation((url, opts) =>
      url === '/api/toll-data/rates'
        ? Promise.reject(new Error('Tariffs unavailable'))
        : fallback(url, opts),
    );
    render(<TollsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Tariffs unavailable');
    expect(screen.queryByText('No published toll tariffs on file')).not.toBeInTheDocument();
    expect(screen.queryByText(/Every toll/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Crossings' }));
    expect(await screen.findByText('Trip Gate')).toBeInTheDocument();
  });

  it('ignores a late response for an older month', async () => {
    const fallback = apiClient.get.getMockImplementation();
    let resolveOld;
    apiClient.get.mockImplementation((url, opts) => {
      if (url !== '/api/tolls/ledger/crossings') return fallback(url, opts);
      if (opts.params.month === '2026-12')
        return new Promise((resolve) => {
          resolveOld = resolve;
        });
      return ok({ rows: [{ ...pass, plazaName: 'November Gate' }], total: 1 });
    });
    render(<TollsPage />);
    await screen.findByText('Test Published Plaza');
    fireEvent.click(screen.getByRole('button', { name: 'Crossings' }));
    await waitFor(() => expect(resolveOld).toBeTypeOf('function'));
    fireEvent.change(screen.getByLabelText('Toll month'), { target: { value: '2026-11' } });
    expect(await screen.findByText('November Gate')).toBeInTheDocument();
    await act(async () => {
      resolveOld({
        data: { data: { rows: [{ ...pass, plazaName: 'Old December Gate' }], total: 1 } },
      });
    });
    expect(screen.queryByText('Old December Gate')).not.toBeInTheDocument();
    expect(screen.getByText('November Gate')).toBeInTheDocument();
  });

  it('retries a failed request', async () => {
    apiClient.get.mockRejectedValueOnce(new Error('Temporary failure'));
    render(<TollsPage />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Test Published Plaza')).toBeInTheDocument();
  });
});
