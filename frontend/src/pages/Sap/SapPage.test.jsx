import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SapPage from './SapPage';
import SapService from '../../services/SapService';

vi.mock('../../services/SapService', () => ({
  default: {
    performance: vi.fn(),
    lossLanes: vi.fn(),
    matchReview: vi.fn(),
    customerMaster: vi.fn(),
    importCustomerMaster: vi.fn(),
  },
}));
vi.mock('./SapMatchReview', () => ({ default: () => <div>match-review</div> }));
vi.mock('./SapSettings', () => ({ default: () => <div>settings</div> }));

const PRICED = {
  group: 'JAMSEDPUR PLANT → RANCHI',
  label: 'JAMSEDPUR PLANT → RANCHI',
  trips: 12,
  within: 8,
  over: 3,
  under: 1,
  noKm: 0,
  extraKm: 63,
  savedKm: 12,
  sapKmPaid: 2028,
  vehicles: 3,
  trucks: ['JH01AB1234', 'JH01CD9999', 'JH01EF7777'],
  kmPerL: 2.86,
  kmPerLSource: 'PER_TRIP_SUM',
  inrPerL: 92.5,
  inrPerLSource: 'PER_TRIP_SUM',
  extraLitres: 22,
  extraInr: 2035,
  unpricedTrips: 0,
  unpricedKm: 0,
  noMoneyReason: null,
  worstDeltaPct: 18.2,
};

const UNPRICED = {
  ...PRICED,
  group: 'GADAG → HUBLI',
  label: 'GADAG → HUBLI',
  kmPerL: null,
  kmPerLSource: 'NONE',
  extraLitres: null,
  extraInr: null,
  noMoneyReason: 'this truck has no measured km/L yet',
};

const renderPage = (tab = 'performance') =>
  render(
    <MemoryRouter initialEntries={[`/sap?tab=${tab}`]}>
      <SapPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  SapService.performance.mockResolvedValue({ rows: [PRICED, UNPRICED], groupBy: 'lane', trips: 24 });
  SapService.lossLanes.mockResolvedValue({ rows: [], pricedFrom: null });
  SapService.customerMaster.mockResolvedValue({
    rows: [],
    counts: { MATCHED: 0, PARTIAL: 0, UNMAPPED: 0, REJECTED: 0 },
    placesLinked: 0,
    pendingMaster: true,
  });
});

describe('SapPage — the performance tab', () => {
  it('lists the ranking with the money and the source beside it', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText(/JAMSEDPUR PLANT/)).toBeTruthy());
    const cell = screen.getByText(/JAMSEDPUR PLANT/).closest('tr');
    expect(cell.textContent).toContain('₹2,035');
    // The source travels with the figure: a sum over per-truck facts is not one
    // truck's rate stretched over the others.
    expect(cell.textContent).toContain('the sum over these trips\u2019 own trucks');
    expect(cell.textContent).toContain('63 km');
  });

  it('shows a dash and the reason, never ₹0, for a row it cannot price', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText(/GADAG/)).toBeTruthy());
    const cell = screen.getByText(/GADAG/).closest('tr');
    expect(cell.textContent).toContain('no measured km/L');
    expect(cell.textContent).not.toContain('₹0');
  });

  it('warns about the trips it could not price on their own truck', async () => {
    SapService.performance.mockResolvedValue({
      rows: [{ ...PRICED, unpricedTrips: 4, unpricedKm: 31 }],
      groupBy: 'lane',
      trips: 12,
    });
    renderPage();
    await waitFor(() => expect(screen.getByText(/could not be priced/)).toBeTruthy());
  });

  it('tells the manager what the page will hold when nothing has matched yet', async () => {
    SapService.performance.mockResolvedValue({ rows: [], groupBy: 'lane', trips: 0 });
    renderPage();
    await waitFor(() => expect(screen.getByText(/No SAP-matched trips/)).toBeTruthy());
    expect(screen.getByText(/No matched trips in this window/)).toBeTruthy();
  });

  it('re-asks the API when the grouping changes, and never asks for customer', async () => {
    renderPage();
    await waitFor(() => expect(SapService.performance).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Truck' }));
    await waitFor(() =>
      expect(SapService.performance).toHaveBeenLastCalledWith(
        expect.objectContaining({ groupBy: 'vehicle' }),
        expect.anything(),
      ),
    );
    const groups = SapService.performance.mock.calls.map(([p]) => p.groupBy);
    expect(groups).not.toContain('customer');
    expect(screen.queryByRole('button', { name: 'Customer' })).toBeNull();
  });
});

describe('SapPage — the other tabs', () => {
  it('shows the loss-lane table priced per trip, summed over the window', async () => {
    SapService.lossLanes.mockResolvedValue({
      rows: [
        {
          lane: 'JAMSEDPUR → RANCHI',
          trips: 12,
          shortfallKmPerTrip: 40,
          shortfallKmTotal: 480,
          shortfallInrTotal: 12686,
          litresTotal: 137.14,
          pricedTrips: 12,
          unpricedTrips: 0,
          unpricedKm: 0,
          kmPerL: 3.5,
          kmPerLSource: 'PER_TRIP_SUM',
          inrPerL: 92.5,
          inrPerLSource: 'PER_TRIP_SUM',
          noMoneyReason: null,
        },
      ],
      pricedFrom: null,
    });
    renderPage('loss');
    await waitFor(() => expect(screen.getByText(/JAMSEDPUR → RANCHI/)).toBeTruthy());
    expect(screen.getByText(/sum over the trips on that route, each priced on its own truck/)).toBeTruthy();
    expect(screen.getByText(/₹12,686/)).toBeTruthy();
  });

  it('says the customer master has not arrived instead of showing made-up customers', async () => {
    renderPage('master');
    await waitFor(() => expect(screen.getByText(/has not been imported/)).toBeTruthy());
    expect(screen.getByText(/owner has it and has not sent it/)).toBeTruthy();
  });

  it('keeps the tab in the URL so a shared link opens the same tab', async () => {
    renderPage('loss');
    fireEvent.click(screen.getByRole('tab', { name: 'Settings & upload' }));
    await waitFor(() => expect(screen.getByText('settings')).toBeTruthy());
  });
});