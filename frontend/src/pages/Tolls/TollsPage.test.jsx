import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../utils/axiosConfig';
import apiMemo from '../../utils/apiMemo';
import TollsPage from './TollsPage';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
const ok = (data) => Promise.resolve({ data: { status: 'success', data } });
const passes = Array.from({ length: 503 }, (_, i) => ({
  _id: `pass-${i}`,
  vehicleId: i % 2 ? 'truck-2' : 'truck-1',
  driverId: i % 2 ? 'driver-2' : 'driver-1',
  registrationNumber: i % 2 ? 'WB00TEST02' : 'WB00TEST01',
  plazaName: i === 502 ? 'Last API Page Plaza' : `Trip Gate ${i}`,
  plazaKey: i === 502 ? 'last api page' : 'trip gate',
  direction: i % 2 ? 'RETURN' : 'ONWARD',
  crossedAt: new Date(Date.parse('2026-12-20T10:00:00Z') - i * 60000).toISOString(),
  amountInr: i === 502 ? null : 500,
  unknownReason: i === 502 ? 'NO_PUBLISHED_RATE' : null,
  reconciled: i === 0,
  unreconciledEstimate: i !== 0,
}));
const vehicles = [
  {
    vehicleId: 'truck-1',
    registrationNumber: 'WB00TEST01',
    charges: 252,
    knownInr: 125515,
    unknownPasses: 1,
    complete: false,
    unreconciledEstimates: 251,
    bySource: { DRIVER_BILL: 1, DETECTED_CROSSING: 251 },
  },
  {
    vehicleId: 'truck-2',
    registrationNumber: 'WB00TEST02',
    charges: 251,
    knownInr: 125500,
    unknownPasses: 0,
    complete: true,
    unreconciledEstimates: 251,
    bySource: { DETECTED_CROSSING: 251 },
  },
];
const drivers = vehicles.map((row, i) => ({
  ...row,
  driverId: `driver-${i + 1}`,
  driverName: `Test Driver ${i + 1}`,
  trips: row.charges,
  vehicles: 1,
}));
const rates = Array.from({ length: 501 }, (_, i) => ({
  sourceKey: `nhai:${i + 1}`,
  name: i === 500 ? 'Last Tariff Page Plaza' : `Published Plaza ${i + 1}`,
  state: 'West Bengal',
  rates: { bus_single: 200, multiaxle_single: 300, axle_4_6_single: 400, axle_7_plus_single: 0 },
}));

function responses(url, { params = {} } = {}) {
  const hasRows =
    params.month === '2026-12' || (params.from <= '2026-12-20' && params.to >= '2026-12-20');
  if (url === '/api/tolls/ledger/crossings') {
    const scope = hasRows
      ? passes.filter((row) => !params.vehicleId || row.vehicleId === params.vehicleId)
      : [];
    const offset = params.cursor ? 500 : 0;
    return ok({
      rows: scope.slice(offset, offset + 500),
      total: scope.length,
      nextCursor: scope.length > offset + 500 ? 'next' : null,
    });
  }
  if (url === '/api/tolls/ledger/report')
    return ok(hasRows ? { vehicles, drivers } : { vehicles: [], drivers: [] });
  if (url === '/api/tolls/ledger/plazas')
    return ok(
      hasRows
        ? {
            rows: [
              {
                id: 'place:507f1f77bcf86cd799439011',
                placeId: '507f1f77bcf86cd799439011',
                plazaKey: 'dankuni',
                name: 'Dankuni Toll Plaza',
                state: 'West Bengal',
                nhNo: '19',
                lat: 22.68,
                lng: 88.29,
                locationAvailable: true,
                crossings: 300,
                trucks: 2,
                trips: 120,
                charges: 300,
                knownInr: 150015,
                unknownPasses: 1,
                unreconciledEstimates: 299,
                acceptedBillInr: 515,
                estimateInr: 149500,
                manualInr: 0,
                lastCrossedAt: '2026-12-20T10:00:00Z',
              },
              {
                id: 'key:legacy gate',
                placeId: null,
                plazaKey: 'legacy gate',
                name: 'Legacy Gate',
                state: null,
                nhNo: null,
                lat: null,
                lng: null,
                locationAvailable: false,
                crossings: 203,
                trucks: 1,
                trips: 80,
                charges: 203,
                knownInr: 101000,
                unknownPasses: 0,
                unreconciledEstimates: 203,
                acceptedBillInr: 0,
                estimateInr: 101000,
                manualInr: 0,
                lastCrossedAt: '2026-12-19T08:00:00Z',
              },
            ],
            summary: {
              crossings: 503,
              trucks: 2,
              charges: 503,
              knownInr: 251015,
              unknownPasses: 1,
              unreconciledEstimates: 502,
              acceptedBillInr: 515,
              estimateInr: 250500,
              manualInr: 0,
            },
          }
        : {
            rows: [],
            summary: {
              crossings: 0,
              trucks: 0,
              charges: 0,
              knownInr: 0,
              unknownPasses: 0,
              unreconciledEstimates: 0,
            },
          },
    );
  if (url === '/api/toll-data/rates')
    return ok({
      records: rates.slice((params.page - 1) * 500, params.page * 500),
      total: rates.length,
    });
  return Promise.reject(new Error(`Unexpected API ${url}`));
}
const renderPage = (url = '/tolls') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <TollsPage />
    </MemoryRouter>,
  );
const card = (name) => within(screen.getByRole('region', { name, exact: true }));
const pickRange = (from, to) => {
  fireEvent.click(screen.getByRole('button', { name: 'Pick dates' }));
  fireEvent.change(screen.getByLabelText('From date'), { target: { value: from } });
  fireEvent.change(screen.getByLabelText('To date'), { target: { value: to } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply', exact: true }));
};
const waitForMonth = async () =>
  expect(await card('Toll crossings').findByText('503')).toBeInTheDocument();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-20T10:00:00Z'));
  vi.clearAllMocks();
  apiMemo.clear();
  apiClient.get.mockImplementation(responses);
  apiClient.post.mockImplementation((_url, { points }) =>
    ok({ places: Object.fromEntries(points.map((p) => [p.key, { label: 'Hastings' }])) }),
  );
});
afterEach(() => {
  cleanup();
  apiMemo.clear();
  vi.useRealTimers();
});

describe('approved Tolls workspace with real client response shapes', () => {
  it('opens Crossings first and uses complete monthly data for the four KPIs', async () => {
    renderPage();
    await waitForMonth();
    expect(screen.getAllByRole('tab')[0]).toHaveTextContent('Crossings');
    expect(screen.getByRole('tab', { name: 'Crossings', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(card('Known toll amount').getByText('₹2,51,015')).toBeInTheDocument();
    expect(card('Trucks with tolls').getByText('2')).toBeInTheDocument();
    expect(card('Unpriced charges').getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–25 of 503 records')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(26);
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/tolls/ledger/crossings',
      expect.objectContaining({
        params: { from: '2026-11-21', to: '2026-12-20', limit: 500, cursor: 'next' },
      }),
    );
  });

  it('searches across API pages and filters unpriced crossings without changing monthly totals', async () => {
    renderPage();
    await waitForMonth();
    fireEvent.change(screen.getByLabelText('Search toll records'), {
      target: { value: 'Last API Page Plaza' },
    });
    const plaza = await screen.findByText('Last API Page Plaza');
    expect(within(plaza.closest('tr')).getByText('Not known')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–1 of 1 records')).toBeInTheDocument();
    expect(card('Toll crossings').getByText('503')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unpriced charges', exact: true }));
    expect(screen.getByLabelText('Search toll records')).toHaveValue('');
    expect(screen.getByLabelText('Crossing status')).toHaveValue('Unpriced');
    expect(await screen.findByText('Last API Page Plaza')).toBeInTheDocument();
  });

  it('sorts the full dataset before paging and resets paging on a date range change', async () => {
    renderPage();
    await waitForMonth();
    fireEvent.click(screen.getByRole('button', { name: 'Truck', exact: true }));
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .every((row) => row.textContent.includes('WB00TEST01')),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next', exact: true }));
    expect(screen.getByText('Showing 26–50 of 503 records')).toBeInTheDocument();
    pickRange('2026-11-01', '2026-11-30');
    expect(await screen.findByText('No toll records in this selection')).toBeInTheDocument();
    expect(card('Toll crossings').getByText('0')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '30 days', exact: true }));
    await waitForMonth();
    expect(screen.getByText('Showing 1–25 of 503 records')).toBeInTheDocument();
  });

  it('uses reconciled ledger totals for truck/driver views and applies a truck filter correctly', async () => {
    renderPage();
    await waitForMonth();
    fireEvent.change(screen.getByLabelText('Toll truck'), { target: { value: 'truck-1' } });
    await waitFor(() => expect(card('Toll crossings').getByText('252')).toBeInTheDocument());
    expect(card('Known toll amount').getByText('₹1,25,515')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'By truck', exact: true }));
    expect(screen.getByText('Partial total')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(2);
    fireEvent.click(screen.getByRole('tab', { name: 'By driver', exact: true }));
    expect(await screen.findByText('Test Driver 1')).toBeInTheDocument();
    expect(screen.getByText('Test Driver 2')).toBeInTheDocument();
    expect(screen.getByText('Driver totals · all trucks')).toBeInTheDocument();
    expect(screen.queryByLabelText('Toll truck')).not.toBeInTheDocument();
    expect(card('Known toll amount').getByText('₹2,51,015')).toBeInTheDocument();
  });

  it('searches the complete national tariff list and keeps absent rates unavailable', async () => {
    renderPage();
    await waitForMonth();
    fireEvent.click(screen.getByRole('tab', { name: 'Plaza master', exact: true }));
    expect(await screen.findByText('Published Plaza 1')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–25 of 501 records')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search toll records'), {
      target: { value: 'Last Tariff Page Plaza' },
    });
    expect(await screen.findByText('Last Tariff Page Plaza')).toBeInTheDocument();
    expect(screen.getByText('₹400')).toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  });

  it('retains healthy crossings when tariffs or the ledger report fail', async () => {
    apiClient.get.mockImplementation((url, opts) =>
      url === '/api/toll-data/rates' || url === '/api/tolls/ledger/report'
        ? Promise.reject(new Error('Unavailable'))
        : responses(url, opts),
    );
    renderPage();
    await waitForMonth();
    expect(card('Known toll amount').getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Trip Gate 0')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Plaza master', exact: true }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(
      screen.queryByText('No published toll tariffs in this selection'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Crossings', exact: true }));
    expect(await screen.findByText('Trip Gate 0')).toBeInTheDocument();
  });

  it('discards a partial crossing range if a later API page fails and supports retry', async () => {
    apiClient.get.mockImplementation((url, opts) =>
      url === '/api/tolls/ledger/crossings' && opts.params.cursor
        ? Promise.reject(new Error('Later page failed'))
        : responses(url, opts),
    );
    renderPage();
    await screen.findByRole('alert');
    expect(card('Toll crossings').getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('Trip Gate 0')).not.toBeInTheDocument();
    apiClient.get.mockImplementation(responses);
    fireEvent.click(screen.getByRole('button', { name: 'Try again', exact: true }));
    await waitForMonth();
    expect(screen.getByText('Trip Gate 0')).toBeInTheDocument();
  });

  it('ignores an older date range response after the selection changes', async () => {
    let resolveOld;
    apiClient.get.mockImplementation((url, opts) =>
      url === '/api/tolls/ledger/crossings' && opts.params.from === '2026-11-21'
        ? new Promise((resolve) => {
            resolveOld = resolve;
          })
        : responses(url, opts),
    );
    renderPage();
    await waitFor(() => expect(resolveOld).toBeTypeOf('function'));
    pickRange('2026-11-01', '2026-11-30');
    expect(await screen.findByText('No toll records in this selection')).toBeInTheDocument();
    await act(async () =>
      resolveOld({ data: { data: { rows: [passes[0]], total: 1, nextCursor: null } } }),
    );
    expect(screen.queryByText('Trip Gate 0')).not.toBeInTheDocument();
    expect(card('Toll crossings').getByText('0')).toBeInTheDocument();
  });

  it('opens a month/view URL directly and supports keyboard tabs and crossing details', async () => {
    renderPage('/tolls?month=2026-12&view=report');
    expect(await screen.findByText('Partial total')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'By truck', exact: true }), { key: 'Home' });
    await waitForMonth();
    fireEvent.click(
      screen.getByRole('button', { name: 'Crossing details for WB00TEST01 at Trip Gate 0' }),
    );
    expect(
      await screen.findByText('The accepted bill replaces this crossing estimate in the ledger'),
    ).toBeInTheDocument();
  });

  it('uses Mileage presets and sends the same inclusive dates to crossings and the ledger', async () => {
    renderPage();
    await waitForMonth();
    expect(screen.getByRole('button', { name: '30 days', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    for (const [label, from, to] of [
      ['Today', '2026-12-20', '2026-12-20'],
      ['Yesterday', '2026-12-19', '2026-12-19'],
      ['7 days', '2026-12-14', '2026-12-20'],
      ['This month', '2026-12-01', '2026-12-20'],
      ['90 days', '2026-09-22', '2026-12-20'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: label, exact: true }));
      await waitFor(() => {
        expect(apiClient.get).toHaveBeenCalledWith(
          '/api/tolls/ledger/report',
          expect.objectContaining({ params: { from, to } }),
        );
        expect(apiClient.get).toHaveBeenCalledWith(
          '/api/tolls/ledger/crossings',
          expect.objectContaining({ params: { from, to, limit: 500 } }),
        );
      });
      if (label === 'Yesterday') {
        expect(await screen.findByText('No toll records in this selection')).toBeInTheDocument();
        expect(card('Known toll amount').getByText('—')).toBeInTheDocument();
      } else await waitForMonth();
    }
  });

  it('allows picking dates years in the past, rejects reversed dates and restores the picked range', async () => {
    renderPage();
    await waitForMonth();
    fireEvent.click(screen.getByRole('button', { name: 'Pick dates' }));
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2021-02-01' } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2020-12-31' } });
    expect(screen.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Start date must be on or before');
    expect(screen.getByLabelText('From date')).not.toHaveAttribute('min');
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2019-11-25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply', exact: true }));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith(
        '/api/tolls/ledger/report',
        expect.objectContaining({ params: { from: '2019-11-25', to: '2020-12-31' } }),
      ),
    );
    expect(await screen.findByText('No toll records in this selection')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pick dates' }));
    expect(screen.getByLabelText('From date')).toHaveValue('2019-11-25');
    expect(screen.getByLabelText('To date')).toHaveValue('2020-12-31');
  });

  it('restores a historic date and view URL directly', async () => {
    renderPage('/tolls?from=2021-01-03&to=2021-01-17&view=report');
    expect(await screen.findByText('No toll records in this selection')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'By truck' })).toHaveAttribute('aria-selected', 'true');
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/tolls/ledger/report',
      expect.objectContaining({ params: { from: '2021-01-03', to: '2021-01-17' } }),
    );
    expect(screen.getByRole('button', { name: 'Pick dates' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows the toll-wise summary tab with Track deep links and unpriced filtering', async () => {
    renderPage('/tolls?view=tolls');
    expect(await screen.findByText('Dankuni Toll Plaza')).toBeInTheDocument();
    expect(card('Toll crossings').getByText('503')).toBeInTheDocument();
    expect(card('Known toll amount').getByText('₹2,51,015')).toBeInTheDocument();
    expect(card('Trucks with tolls').getByText('2')).toBeInTheDocument();
    expect(card('Unpriced charges').getByText('1')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Open Dankuni Toll Plaza in Track' });
    const href = link.getAttribute('href');
    expect(href).toContain('/live-tracking?');
    const parsed = new URL(href, 'https://app.gnbedge.in');
    expect(parsed.searchParams.get('view')).toBe('places');
    expect(parsed.searchParams.get('placesTab')).toBe('places');
    expect(parsed.searchParams.get('toll')).toBe('507f1f77bcf86cd799439011');
    expect(parsed.searchParams.get('tollFrom')).toBe('2026-11-21');
    expect(parsed.searchParams.get('tollTo')).toBe('2026-12-20');
    expect(screen.getByText('Location unavailable')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ledger coverage'), { target: { value: 'Unpriced' } });
    expect(screen.getByText('Dankuni Toll Plaza')).toBeInTheDocument();
    expect(screen.queryByText('Legacy Gate')).not.toBeInTheDocument();
  });

  it('passes the selected truck into the Open in Track link on the By toll tab', async () => {
    renderPage('/tolls?view=tolls&truck=truck-1');
    const link = await screen.findByRole('link', { name: 'Open Dankuni Toll Plaza in Track' });
    const parsed = new URL(link.getAttribute('href'), 'https://app.gnbedge.in');
    expect(parsed.searchParams.get('tollTruck')).toBe('truck-1');
  });

  describe('one crossing', () => {
    // The row of the report: an unnamed booth, a truck whose class IS known.
    const unnamed = {
      _id: 'pass-unnamed',
      tripId: 'aaaaaaaaaaaaaaaaaaaaaaa1',
      vehicleId: 'truck-1',
      driverId: 'driver-1',
      driverSource: null,
      registrationNumber: 'WB00TEST01',
      plazaName: 'Toll Plaza',
      plazaNamed: false,
      plazaKey: 'booth:22.56,88.31',
      booth: { lat: 22.564623, lng: 88.316564 },
      plazaPlace: { placeId: 'p1', nhNo: null, state: null, tariffListed: false },
      direction: 'UNKNOWN',
      matchMethod: 'ROAD_EDGE',
      tollClass: { group: 'bus', source: 'MODEL_GVW', basis: '1916 LPT SWB (19 t)' },
      crossedAt: '2026-12-20T09:37:10Z',
      amountInr: null,
      unknownReason: 'NO_PUBLISHED_RATE',
      reconciled: false,
    };
    const nextToll = {
      ...unnamed,
      _id: 'pass-next',
      plazaName: 'Dankuni Toll Plaza',
      plazaNamed: true,
      plazaKey: 'dankuni',
      crossedAt: '2026-12-20T09:50:00Z',
      direction: 'ONWARD',
      amountInr: 455,
      unknownReason: null,
    };
    const serve = (rows) =>
      apiClient.get.mockImplementation((url, config) =>
        url === '/api/tolls/ledger/crossings'
          ? ok({ rows, total: rows.length, nextCursor: null })
          : responses(url, config),
      );
    const openUnnamed = async () => {
      renderPage();
      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Crossing details for WB00TEST01 at Unnamed toll plaza',
        }),
      );
      return within(await screen.findByRole('dialog'));
    };

    it('explains an unpriced crossing with its real reason and evidence', async () => {
      serve([unnamed, nextToll]);
      const drawer = await openUnnamed();
      expect(drawer.getByText('This plaza is not in any published toll list')).toBeInTheDocument();
      expect(drawer.getByText('Bus / 2 axle')).toBeInTheDocument();
      expect(drawer.getByText('1916 LPT SWB (19 t) · from the truck model')).toBeInTheDocument();
      expect(drawer.getByText(/road passes through the toll booth/)).toBeInTheDocument();
      expect(drawer.getByText('Test Driver 1')).toBeInTheDocument();
      expect(await drawer.findByText('Hastings')).toBeInTheDocument();
      // No direction was decided, so none is claimed.
      expect(drawer.queryByText('Onward')).not.toBeInTheDocument();
      expect(drawer.getByRole('link', { name: /Open trip/ })).toHaveAttribute(
        'href',
        '/auto-trips/aaaaaaaaaaaaaaaaaaaaaaa1',
      );
    });

    it('moves to another toll of the same trip, and closes', async () => {
      serve([unnamed, nextToll]);
      const drawer = await openUnnamed();
      fireEvent.click(drawer.getByRole('button', { name: /Dankuni Toll Plaza/ }));
      expect(await drawer.findByText('₹455')).toBeInTheDocument();
      expect(drawer.getByText('Onward')).toBeInTheDocument();
      fireEvent.click(drawer.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('works with a server that does not send the new facts yet', async () => {
      const { matchMethod, booth, plazaPlace, plazaNamed, tollClass, ...old } = unnamed;
      void [matchMethod, booth, plazaPlace, plazaNamed, tollClass];
      serve([old]);
      renderPage();
      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Crossing details for WB00TEST01 at Toll Plaza',
        }),
      );
      const drawer = within(await screen.findByRole('dialog'));
      expect(drawer.getAllByText('Not known').length).toBeGreaterThanOrEqual(3);
    });
  });

  it('never shows ₹0 for a truck or a plaza whose charges all have no amount', async () => {
    apiClient.get.mockImplementation((url, config) =>
      url === '/api/tolls/ledger/report'
        ? ok({
            vehicles: [
              {
                vehicleId: 'truck-9',
                registrationNumber: 'WB00TEST09',
                charges: 27,
                knownInr: 0,
                unknownPasses: 27,
                unreconciledEstimates: 27,
                bySource: { DETECTED_CROSSING: 27 },
              },
            ],
            drivers: [],
          })
        : responses(url, config),
    );
    renderPage('/tolls?view=report');
    const row = (await screen.findByText('WB00TEST09', { selector: '.mhub-plate' })).closest('tr');
    expect(within(row).getByText('Not known')).toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
    expect(card('Known toll amount').getByText('Not known')).toBeInTheDocument();
  });
});
