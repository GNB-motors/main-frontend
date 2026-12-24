import { changeField } from '@/test/changeField';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import MileagePage from './MileagePage';
import DieselRefuelReport from '../Reports/reports/DieselRefuelReport';
import apiClient from '../../utils/axiosConfig';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { getUserRole } from '../../utils/session.js';
import * as chatUpload from './chatUploadStore';
import { invalidateVehicleList } from '../../services/vehicleListService';
import { digestDestination } from '../DailyDigest/digestDestination';

vi.mock('../../utils/axiosConfig', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock('../../contexts/FeatureFlagsContext', () => ({
  useFeatureFlags: vi.fn(),
}));

vi.mock('../../utils/session.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getUserRole: vi.fn(),
}));

// A BD-style row as PR #142 sends it: matched, flagged against the corrected
// figure, with the old raw-gauge check kept for audit.
const feed = {
  status: 'success',
  data: [
    {
      id: 'log_1',
      source: 'MATCHED',
      verificationStatus: 'FLAGGED',
      vehicleNumber: 'WB25V8040',
      vehicleModel: 'Signa 4825.TK',
      at: '2026-10-01T10:00:00.000Z',
      litres: 120,
      slip: {
        id: 'log1',
        litres: 120,
        totalAmount: 11400,
        rate: 95,
        location: 'IOCL Dankuni',
        fuelType: 'DIESEL',
        fillingType: 'FULL_TANK',
        odometerReading: 418920,
        odometerSource: 'FLEETEDGE',
        documentId: 'doc1',
      },
      sensor: {
        litres: 80,
        rawLitres: 76.4,
        correction: 'V2_GAIN',
        gain: 1.05,
        gainBills: 12,
        bandL: 6.2,
        billVarianceL: -40,
        billToleranceL: 7.5,
        billFlag: true,
        claimedLitres: 120,
        v1BillVarianceL: -43.6,
        v1BillFlag: true,
      },
    },
    {
      id: 'fill_2',
      source: 'SENSOR',
      verificationStatus: 'UNVERIFIED',
      vehicleNumber: '',
      vehicleModel: null,
      at: '2026-10-02T08:30:00.000Z',
      litres: 65,
      slip: null,
      sensor: {
        litres: 65,
        rawLitres: 65,
        correction: 'RAW',
        gainBills: 0,
        bandL: null,
        lat: 22.57,
        lng: 88.36,
        billVarianceL: null,
        billFlag: false,
      },
    },
  ],
  meta: {
    total: 2,
    totalPages: 1,
    verified: 18,
    flagged: 1,
    unverified: 1,
    slipOnly: 4,
    sensorGlitch: 3,
    totalSpendInr: 250000,
  },
};

const models = {
  status: 'success',
  data: [
    {
      model: 'Signa',
      avgMileage: 3.8,
      totalDistanceKm: 3800,
      totalFuelL: 1000,
      vehicleCount: 4,
      vehicles: [
        {
          vehicleId: 'v1',
          vehicleNumber: 'KA01AB1234',
          avgMileage: 3.9,
          recordCount: 5,
          totalDistanceKm: 1950,
          totalFuelL: 500,
        },
      ],
    },
  ],
  meta: { excludedCycleCount: 2 },
};

const flagsFor = (on) => ({
  ready: true,
  canAccess: (key) => on.includes(key),
  isEnabled: (key) => on.includes(key),
});

const Where = () => {
  const location = useLocation();
  return <span data-testid="where">{`${location.pathname}${location.search}`}</span>;
};

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Where />
      <MileagePage />
    </MemoryRouter>,
  );

const feedCalls = () =>
  apiClient.get.mock.calls.filter(
    ([url, opts]) => url === '/api/fuel-logs/unified' && opts.params.limit !== 1,
  );

function mockApi() {
  vi.clearAllMocks();
  invalidateVehicleList();
  getUserRole.mockReturnValue('OWNER');
  apiClient.get.mockImplementation((url) => {
    if (url === '/api/vehicles/metadata')
      return Promise.resolve({
        data: {
          data: {
            manufacturers: [
              { value: 'TATA', label: 'Tata' },
              { value: 'ASHOK LEYLAND', label: 'Ashok Leyland' },
              { value: 'VOLVO', label: 'Volvo' },
            ],
          },
        },
      });
    if (url === '/api/fuel-logs/unified') return Promise.resolve({ data: feed });
    if (url === '/api/mileage/model-comparison') return Promise.resolve({ data: models });
    if (url === '/api/extension/status')
      return Promise.resolve({
        data: { data: { total: 3, completed: 2, flagged: 1, needsAction: 1 } },
      });
    if (url === '/api/extension/comparisons')
      return Promise.resolve({
        data: {
          data: {
            records: [
              {
                _id: 'audit-1',
                vehicleNumber: 'WB25V8040',
                billFuelConsumed: 120,
                fleetEdgeFuelConsumed: 100,
                status: 'COMPLETED',
              },
            ],
            total: 1,
            totalPages: 1,
          },
        },
      });
    if (url === '/api/mileage-rollup')
      return Promise.resolve({
        data: {
          data: {
            kmPerLitre: {
              fleet: {
                vehicles: 10,
                vehiclesPublished: 2,
                cycles: 11,
                km: 5131.2,
                litres: 1734.2,
                kmPerL: 2.96,
              },
              ecu: { kmPerL: 3.02 },
              gap: { kmPerL: -0.06 },
              ranking: [],
              withheld: [],
              groups: [],
            },
          },
        },
      });
    if (url === '/api/fleet-view/mileage')
      return Promise.resolve({
        data: { status: 'success', data: { items: [], totals: {} } },
      });
    if (url === '/api/mileage/fleet-overview') {
      return Promise.resolve({
        data: {
          status: 'success',
          data: [{ vehicleId: 'v1', vehicleNumber: 'KA01AB1234', avgMileage: 3.9 }],
          meta: { total: 1 },
        },
      });
    }
    if (url === '/api/mileage/intervals') {
      return Promise.resolve({ data: { status: 'success', data: [], meta: { total: 0 } } });
    }
    if (url === '/api/reports/fuel-cycles') {
      return Promise.resolve({
        data: {
          status: 'success',
          data: {
            total: 1,
            rows: [
              {
                _id: 'c1',
                fullBasis: 'REGISTER_MAIN',
                registrationNumber: 'WB11J8562',
                open: { source: 'BILL', at: '2026-10-01T04:00:00Z', odo: 100000 },
                close: { source: 'BILL', at: '2026-10-04T04:00:00Z', odo: 101200 },
                km: { odo: 1200 },
                fuel: { bills: 400, ecu: 380, tankDelta: 0 },
                mileage: { tankToTank: 3, ecu: 3.16 },
                coverage: { kmMeasured: 0.92, fuelEcu: 0.5 },
                flags: [],
                status: 'RECONCILED',
              },
            ],
          },
        },
      });
    }
    if (url.startsWith('/api/photo-imports/chat-export/jobs/')) {
      return Promise.resolve({
        data: {
          status: 'success',
          data: {
            state: 'done',
            progress: { read: 2, total: 2 },
            result: { filename: 'chat.zip', messages: 4, photos: 2, failed: [] },
          },
        },
      });
    }
    if (url === '/api/documents/doc1') {
      return Promise.resolve({
        data: { success: true, data: { _id: 'doc1', publicUrl: 'https://s3.example/bill-1.jpg' } },
      });
    }
    if (url === '/api/fuel-integrity/pump-ledger') {
      return Promise.resolve({
        data: {
          status: 'success',
          data: {
            fuelPriceInrPerL: 92.5,
            disclaimer: 'All ₹ figures are estimates.',
            pumps: [
              {
                pump: 'HP Bagnan',
                fills: 9,
                flaggedFills: 2,
                claimedLitres: 1800,
                actualLitres: 1750,
                shortfallLitres: 50,
                shortfallPct: 2.78,
                estimatedLossInr: 4625,
                lastFillAt: '2026-10-05T06:00:00Z',
              },
            ],
          },
        },
      });
    }
    if (url === '/api/vehicles/options') {
      return Promise.resolve({
        data: {
          status: 'success',
          data: [
            {
              _id: 'v9',
              registrationNumber: 'WB11J8562',
              model: 'SIGNA 5530.S 4x2',
              manufacturer: 'TATA',
            },
            {
              _id: 'v8',
              registrationNumber: 'WB11J8563',
              model: 'AVTR',
              manufacturer: 'ASHOK LEYLAND',
            },
          ],
          meta: { total: 2, page: 1, limit: 500, totalPages: 1 },
        },
      });
    }
    if (url === '/api/fuel-model/expected') {
      return Promise.resolve({
        data: {
          success: true,
          windows: [
            {
              windowFrom: '2026-10-08T03:00:00Z',
              distanceKm: 40,
              actualL: 12,
              expectedL: 10,
              deviationL: 2,
              deviationPct: 20,
              source: 'REGRESSION',
            },
          ],
          summary: { count: 1, scoredCount: 1, totalDeviationL: 2, avgDeviationPct: 20 },
        },
      });
    }
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

const daysBetween = (params) =>
  Math.round((new Date(params.to) - new Date(params.from)) / 86400000);

const rowOf = (plate) => screen.getAllByText(plate)[0].closest('tr');

describe('MileagePage', () => {
  beforeEach(mockApi);

  it('changes the view choices beside the section tabs while preserving the date and manufacturer filters', async () => {
    useFeatureFlags.mockReturnValue(
      flagsFor(['fuelIntegrity', 'fuelComparison', 'vehicleActivity', 'fuelModel', 'autoTrips']),
    );
    const { container } = renderAt(
      '/mileage?tab=live&from=2026-05-01&to=2026-05-07&manufacturer=TATA',
    );
    const navigation = container.querySelector('.mhub-navigation');
    expect(navigation).toContainElement(screen.getByRole('tablist', { name: 'Section' }));
    expect(navigation).toContainElement(screen.getByRole('group', { name: 'Fills views' }));
    expect(screen.getByRole('button', { name: 'Fill records' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Mileage' }));
    const mileageViews = await screen.findByRole('group', { name: 'Mileage views' });
    expect(navigation).toContainElement(mileageViews);
    expect(screen.queryByRole('group', { name: 'Fills views' })).not.toBeInTheDocument();
    expect(
      within(mileageViews)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['By truck', 'Full tank to full tank', 'Used vs expected']);

    fireEvent.click(within(mileageViews).getByRole('button', { name: 'Full tank to full tank' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Full tank to full tank' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(screen.getByTestId('where')).toHaveTextContent('view=completed');
    expect(screen.getByTestId('where')).toHaveTextContent('from=2026-05-01');
    expect(screen.getByTestId('where')).toHaveTextContent('to=2026-05-07');
    expect(screen.getByTestId('where')).toHaveTextContent('manufacturer=TATA');
  });

  it.each([
    ['tab=live', 'combobox', 'Result'],
    ['tab=live&subtab=pumps', 'searchbox', 'Pump or highway'],
    ['tab=live&subtab=ecu', 'combobox', 'Audit status'],
    ['tab=mileage', 'group', 'Display mode'],
    ['tab=mileage&view=completed', 'group', 'Display mode'],
    ['tab=mileage&view=expected', 'combobox', 'Truck'],
  ])('keeps %s controls in the single shared toolbar', async (query, role, name) => {
    useFeatureFlags.mockReturnValue(
      flagsFor(['fuelIntegrity', 'fuelComparison', 'vehicleActivity', 'fuelModel', 'autoTrips']),
    );
    const { container } = renderAt(`/mileage?${query}&from=2026-08-01&to=2026-08-04`);
    const control = await screen.findByRole(role, { name });
    const toolbar = container.querySelector('#mhub-workspace > .mhub-toolbar');
    await waitFor(() => expect(toolbar).toContainElement(control));
    expect(
      await within(toolbar).findByRole('button', { name: 'Column visibility' }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('#mhub-workspace .mhub-toolbar')).toHaveLength(1);
    const views = screen.getByRole('group', {
      name: query.includes('tab=live') ? 'Fills views' : 'Mileage views',
    });
    expect(container.querySelector('.mhub-navigation')).toContainElement(views);
    expect(toolbar).not.toContainElement(views);
    expect(screen.queryByRole('combobox', { name: 'Change view' })).not.toBeInTheDocument();
    expect(container.querySelector('.mhub-view .operational-view-controls')).toBeNull();
    expect(container.querySelectorAll('#mhub-workspace .mhub-kpis')).toHaveLength(0);
  });

  it('switches sections with arrow keys, Home and End while keeping the shared filters', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?tab=live&from=2026-09-01&to=2026-09-07&manufacturer=TATA');
    const fills = screen.getByRole('tab', { name: 'Fills' });
    const mileage = screen.getByRole('tab', { name: 'Mileage' });
    expect(fills).toHaveAttribute('tabindex', '0');
    expect(mileage).toHaveAttribute('tabindex', '-1');
    fills.focus();
    fireEvent.keyDown(fills, { key: 'ArrowRight' });
    expect(mileage).toHaveFocus();
    await waitFor(() => expect(mileage).toHaveAttribute('aria-selected', 'true'));
    expect(mileage).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('where')).toHaveTextContent('from=2026-09-01');
    expect(screen.getByTestId('where')).toHaveTextContent('to=2026-09-07');
    expect(screen.getByTestId('where')).toHaveTextContent('manufacturer=TATA');

    fireEvent.keyDown(mileage, { key: 'ArrowLeft' });
    expect(fills).toHaveFocus();
    await waitFor(() => expect(fills).toHaveAttribute('aria-selected', 'true'));
    fireEvent.keyDown(fills, { key: 'Home' });
    expect(mileage).toHaveFocus();
    await waitFor(() => expect(mileage).toHaveAttribute('aria-selected', 'true'));
    fireEvent.keyDown(mileage, { key: 'End' });
    expect(fills).toHaveFocus();
    expect(fills).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(feedCalls().length).toBeGreaterThan(0));
  });

  it.each([
    ['live', 'subtab=pumps', 'Fills checked', '/api/fuel-integrity/pump-ledger'],
    ['live', 'subtab=ecu', 'Billed diesel', '/api/extension/comparisons'],
  ])(
    'shows only four top KPI cards for %s %s, from the view’s own request',
    async (tab, query, label, endpoint) => {
      useFeatureFlags.mockReturnValue(
        flagsFor(['fuelIntegrity', 'fuelComparison', 'vehicleActivity']),
      );
      const { container } = renderAt(`/mileage?tab=${tab}&${query}`);

      await waitFor(() => {
        const top = container.querySelector('.mhub-kpi-slot');
        expect(within(top).getByRole('region', { name: label })).toBeInTheDocument();
        expect(top.querySelectorAll('.mhub-kpi')).toHaveLength(4);
      });
      await waitFor(() =>
        expect(apiClient.get.mock.calls.filter(([url]) => url === endpoint)).toHaveLength(1),
      );
      expect(container.querySelector('#mhub-workspace .mhub-kpis')).toBeNull();
      expect(container.querySelector('#mhub-workspace .fc-kpi-grid')).toBeNull();
      expect(
        screen.queryByRole('region', { name: 'Fill-to-fill mileage' }),
      ).not.toBeInTheDocument();
    },
  );

  it('keeps the shared fill filters in place when switching between table and chart', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    const { container } = renderAt('/mileage?tab=live&dates=7DAYS&fillStatus=flagged');
    const toolbar = container.querySelector('#mhub-workspace > .mhub-toolbar');
    fireEvent.click(await within(toolbar).findByRole('button', { name: 'Chart View' }));
    expect(
      await screen.findByRole('figure', { name: 'Billed fill spend by truck' }),
    ).toBeInTheDocument();
    expect(within(toolbar).getByRole('combobox', { name: 'Result' })).toHaveValue('flagged');
    expect(container.querySelectorAll('.operational-view-switch')).toHaveLength(1);
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Table View' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(within(toolbar).getByRole('combobox', { name: 'Result' })).toHaveValue('flagged');
    expect(screen.getByTestId('where')).toHaveTextContent('dates=7DAYS');
  });

  it('keeps engine KPI actions connected to the audit filter in the shared toolbar', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelComparison', 'vehicleActivity']));
    const { container } = renderAt('/mileage?tab=live&subtab=ecu&from=2026-07-01&to=2026-07-04');
    fireEvent.click(await screen.findByRole('button', { name: 'Flagged comparisons' }));
    const toolbar = container.querySelector('#mhub-workspace > .mhub-toolbar');
    expect(within(toolbar).getByRole('combobox', { name: 'Audit status' })).toHaveValue('flagged');
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith(
        '/api/extension/comparisons',
        expect.objectContaining({
          params: expect.objectContaining({
            flaggedOnly: 'true',
            fromDate: '2026-06-30T18:30:00.000Z',
            toDate: '2026-07-04T18:29:59.999Z',
          }),
        }),
      ),
    );
  });

  it('restores the four fill KPIs when leaving a view with its own summary', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    const { container } = renderAt('/mileage?tab=live&subtab=pumps');
    expect(await screen.findByRole('region', { name: 'Fills checked' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fill records' }));
    expect(await screen.findByRole('region', { name: 'Diesel spend' })).toBeInTheDocument();
    expect(container.querySelector('.mhub-kpi-slot').querySelectorAll('.mhub-kpi')).toHaveLength(4);
    expect(screen.queryByRole('region', { name: 'Fills checked' })).not.toBeInTheDocument();
  });

  it('keeps four pump summary cards during loading and on failure', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    const original = apiClient.get.getMockImplementation();
    let fail;
    apiClient.get.mockImplementation((url, options) =>
      url === '/api/fuel-integrity/pump-ledger'
        ? new Promise((_, reject) => {
            fail = reject;
          })
        : original(url, options),
    );
    const { container } = renderAt('/mileage?tab=live&subtab=pumps');
    await waitFor(() => expect(fail).toBeTypeOf('function'));
    const top = container.querySelector('.mhub-kpi-slot');
    expect(top.querySelectorAll('.mhub-kpi')).toHaveLength(4);
    expect(within(top).getByRole('region', { name: 'Fills checked' })).toHaveTextContent('…');
    fail(new Error('Offline'));
    await waitFor(() =>
      expect(within(top).getByRole('region', { name: 'Fills checked' })).toHaveTextContent('—'),
    );
    expect(top.querySelectorAll('.mhub-kpi')).toHaveLength(4);
  });

  it('shows plain-word figures and tags, with the maths kept out of the rows', async () => {
    useFeatureFlags.mockReturnValue(
      flagsFor(['fuelIntegrity', 'vehicleActivity', 'fuelComparison']),
    );
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));

    expect(screen.getByRole('heading', { name: 'Diesel & Mileage' })).toBeInTheDocument();
    const workspace = screen.getByRole('tabpanel', { name: 'Fills' });
    expect(within(workspace).getByRole('region', { name: 'Dates' })).toBeInTheDocument();
    expect(within(workspace).getByRole('combobox', { name: 'Manufacturer' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Mileage', 'Fills']);
    expect(
      within(screen.getByRole('group', { name: 'Fills views' }))
        .getAllByRole('button')
        .map((option) => option.textContent),
    ).toEqual(['Fill records', 'Pump ledger', 'Bill vs engine']);
    expect(
      screen
        .getByRole('region', { name: 'Bills to check' })
        .compareDocumentPosition(screen.getByRole('button', { name: '7 days' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(document.getElementById('report-side-nav')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Fill-to-fill mileage' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText('Fill-to-fill mileage')).toHaveTextContent('3.80km/L'),
    );
    expect(screen.getByLabelText('Sensor fills matched')).toHaveTextContent('19of 20');
    expect(screen.getByText('1 without a confirmed match')).toBeInTheDocument();
    expect(screen.getByLabelText('Bills to check')).toHaveTextContent('1');
    expect(screen.getByText('Bill and tank readings disagree')).toBeInTheDocument();

    expect(within(rowOf('WB25V8040')).getByText('Bill too high')).toHaveClass('status-chip');
    expect(within(rowOf('WB25V8040')).getByText('80 L')).toBeInTheDocument();
    expect(within(rowOf('WB25V8040')).getByText('120 L')).toBeInTheDocument();
    expect(screen.getByText('Bill missing', { selector: '.status-chip' })).toBeInTheDocument();

    // The arithmetic is behind ⓘ, not printed in the row.
    expect(screen.queryByText(/Gauge rose/)).not.toBeInTheDocument();
    expect(screen.queryByText(/± 6\.2 L/)).not.toBeInTheDocument();
    expect(screen.queryByText('Corrected')).not.toBeInTheDocument();

    expect(screen.queryByText(/Watchlist/i)).not.toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalledWith('/api/trips/active');

    const [, opts] = feedCalls()[0];
    expect(opts.params.from).toMatch(/T18:30:00\.000Z$/); // start of an IST day
    expect(opts.params.to).toMatch(/T18:29:59\.999Z$/); // end of an IST day
    expect(daysBetween(opts.params)).toBe(30);
  });

  it('opens By truck from the mileage card without changing the shared dates', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?dates=7DAYS&tab=live');

    fireEvent.click(await screen.findByRole('button', { name: 'Fill-to-fill mileage' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'By truck' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/mileage?dates=7DAYS&tab=mileage&view=vehicles',
    );
  });

  it('opens the diesel discrepancy queue using the same feed as the KPI', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    renderAt('/mileage?tab=live&dates=7DAYS&search=ignored');

    fireEvent.click(await screen.findByRole('button', { name: 'Bills to check' }));
    expect(screen.getByRole('tab', { name: 'Fills' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Fill records' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('combobox', { name: 'Result' })).toHaveValue('flagged');
    expect(await screen.findByRole('option', { name: 'Needs checking (1)' })).toBeInTheDocument();
    await waitFor(() =>
      expect(feedCalls().at(-1)[1].params).toMatchObject({ fuelType: 'DIESEL', status: 'flagged' }),
    );
    expect(feedCalls().at(-1)[1].params.search).toBeUndefined();
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/api/fuel-comparison/records',
      expect.anything(),
    );
  });

  it('opens on the Mileage tab when no tab is asked for', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    renderAt('/mileage');

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Mileage/ })).toHaveAttribute('aria-selected', 'true'),
    );
  });

  it('falls back to Fills when the viewer has no Mileage access', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage');

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Fills' })).toHaveAttribute('aria-selected', 'true'),
    );
  });

  it('accepts the old performance tab key and makes the address canonical', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?tab=performance&view=cycles');

    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/mileage?tab=mileage&view=cycles'),
    );
    expect(screen.getByRole('tab', { name: /Mileage/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('ⓘ next to a result shows how it was worked out', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    fireEvent.click(
      within(rowOf('WB25V8040')).getByRole('button', { name: 'How is this worked out?' }),
    );

    expect(await screen.findByText('Bill is more than the tank got')).toBeInTheDocument();
    expect(screen.getByText('Gauge rose')).toBeInTheDocument();
    expect(screen.getByText('76.4 L')).toBeInTheDocument();
    expect(screen.getByText('from 12 bills of this truck')).toBeInTheDocument();
    expect(screen.getByText('± 7.5 L')).toBeInTheDocument();
  });

  it('one date bar drives every list: quick dates and picked dates', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=live');
    await waitFor(() => expect(feedCalls().length).toBeGreaterThan(0));

    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(daysBetween(feedCalls().at(-1)[1].params)).toBe(7));

    fireEvent.click(screen.getByRole('button', { name: 'Pick dates' }));
    const initialReads = feedCalls().length;
    changeField(screen.getByLabelText('From date'), { target: { value: '2026-08-01' } });
    changeField(screen.getByLabelText('To date'), { target: { value: '2026-08-31' } });
    expect(feedCalls()).toHaveLength(initialReads);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(feedCalls().at(-1)[1].params.from).toBe('2026-07-31T18:30:00.000Z'));
    await waitFor(() => expect(screen.queryByLabelText('From date')).not.toBeInTheDocument());
    expect(screen.getByText('1 Aug – 31 Aug 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('opens with picked dates from the URL', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=live&from=2026-09-01&to=2026-09-03');
    await waitFor(() => expect(feedCalls().length).toBeGreaterThan(0));
    expect(daysBetween(feedCalls()[0][1].params)).toBe(3);
    expect(screen.getByText('1 Sep – 3 Sep 2026')).toBeInTheDocument();
    expect(screen.queryByLabelText('From date')).not.toBeInTheDocument();
  });

  it('uses the Digest fuel window for the real feed request and keeps it on tab changes', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    renderAt(digestDestination('/mileage', '2026-11-04', 7));
    fireEvent.click(screen.getByRole('tab', { name: 'Fills' }));
    await waitFor(() => expect(feedCalls().length).toBeGreaterThan(0));
    expect(feedCalls()[0][1].params).toMatchObject({
      from: '2026-10-28T18:30:00.000Z',
      to: '2026-11-04T18:29:59.999Z',
    });
    expect(screen.getByText('29 Oct – 4 Nov 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Mileage' }));
    expect(screen.getByTestId('where').textContent).toContain('from=2026-10-29');
    expect(screen.getByTestId('where').textContent).toContain('to=2026-11-04');
  });

  it('offers explicit naming actions instead of linking pump names away from Mileage', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    const placed = {
      ...feed,
      data: [
        {
          ...feed.data[0],
          place: { id: 's1', hubId: 'site:s1', name: 'Dankuni pump', siteType: 'FUEL_PUMP' },
        },
        {
          ...feed.data[1],
          place: { id: 's2', hubId: 'site:s2', name: null, siteType: 'FUEL_PUMP' },
        },
      ],
    };
    apiClient.get.mockImplementation((url) =>
      url === '/api/fuel-logs/unified'
        ? Promise.resolve({ data: placed })
        : Promise.resolve({ data: { status: 'success', data: [] } }),
    );
    renderAt('/mileage?tab=live');

    expect(await screen.findByText('Dankuni pump')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dankuni pump' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View pump' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Name pump' })).toBeInTheDocument();
  });

  it('keeps gauge jumps out of the list, behind their own chip', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=live');

    const result = await screen.findByRole('combobox', { name: 'Result' });
    await waitFor(() =>
      expect(within(result).getByRole('option', { name: 'Gauge jumps (3)' })).toBeInTheDocument(),
    );
    expect(within(result).getByRole('option', { name: 'All fills (24)' })).toBeInTheDocument();
    expect(feedCalls()[0][1].params.status).toBeUndefined();

    fireEvent.change(result, { target: { value: 'sensor_glitch' } });
    await waitFor(() =>
      expect(feedCalls().some(([, o]) => o.params.status === 'sensor_glitch')).toBe(true),
    );
  });

  it('shows a Digest estimate for the exact missing-bill fill without adding it to diesel spend', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fleetIntelligence']));
    const original = apiClient.get.getMockImplementation();
    const at = new Date().toISOString();
    apiClient.get.mockImplementation((url, options) => {
      if (url === '/api/fuel-logs/unified')
        return Promise.resolve({
          data: {
            ...feed,
            data: [
              feed.data[0],
              {
                ...feed.data[1],
                vehicleNumber: 'WB11F4662',
                at,
                sensor: { ...feed.data[1].sensor, litres: 178 },
              },
            ],
          },
        });
      if (url === '/api/owner-value/refuelling-today')
        return Promise.resolve({
          data: {
            data: {
              fills: [
                {
                  registrationNumber: 'WB11F4662',
                  refuelTime: at,
                  litres: 178,
                  amountInr: 16910,
                  tankVerified: null,
                },
                {
                  registrationNumber: 'WB25V8040',
                  refuelTime: feed.data[0].at,
                  litres: 80,
                  amountInr: 999,
                  tankVerified: true,
                },
              ],
            },
          },
        });
      return original(url, options);
    });
    renderAt('/mileage?tab=live');
    const fill = await screen.findByRole('button', { name: 'Open fill for WB11F4662' });
    fireEvent.click(screen.getByRole('button', { name: 'Column visibility' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Rate' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Amount' }));
    const missingRow = within(fill.closest('tr'));
    expect(await missingRow.findByText('₹95.00/L')).toBeInTheDocument();
    expect(missingRow.getByText('₹16,910.00')).toBeInTheDocument();
    expect(missingRow.getAllByText('Estimated')).toHaveLength(2);
    expect(within(rowOf('WB25V8040')).queryByText('Estimated')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Diesel spend' })).toHaveTextContent('₹2.5L');

    fireEvent.click(fill);
    expect(await screen.findByText('Estimated fill cost')).toBeInTheDocument();
  });

  it('opens a fill with what happened, what to do, and the maths folded away', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'Open fill for WB25V8040' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('The bill says 120 L, the tank got about 80 L.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Check the bill photo and ask the driver/)).toBeInTheDocument();
    expect(within(dialog).getByText('Bill too high')).toBeInTheDocument();
    expect(within(dialog).getByText('4,18,920 km (Truck tracker)')).toBeInTheDocument();
    expect(within(dialog).getByText('How we worked this out')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Edit/ })).toBeInTheDocument();
  });

  it('only owners and managers can edit or delete a bill', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    getUserRole.mockReturnValue('DRIVER');
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'Open fill for WB25V8040' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });

  it('opens the bill photo in a popup over the drawer, not a new tab', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'Open fill for WB25V8040' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /See bill photo/ }));

    const img = await screen.findByRole('img', { name: 'Fuel bill · WB25V8040' });
    expect(img).toHaveAttribute('src', 'https://s3.example/bill-1.jpg');
    expect(open).not.toHaveBeenCalled();

    // Closing the photo leaves the drawer open.
    fireEvent.click(screen.getByTitle('Close (Esc)'));
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'Fuel bill · WB25V8040' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    open.mockRestore();
  });

  it('edits a bill through PUT /api/mileage/fuel-log/:id and refetches', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    apiClient.put.mockResolvedValue({ data: { status: 'success' } });
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    const before = feedCalls().length;
    fireEvent.click(screen.getByRole('button', { name: 'Open fill for WB25V8040' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Edit/ }));
    changeField(within(dialog).getByLabelText('Litres'), { target: { value: '118' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(apiClient.put).toHaveBeenCalled());
    const [url, body] = apiClient.put.mock.calls[0];
    expect(url).toBe('/api/mileage/fuel-log/log1');
    expect(body).toMatchObject({ litres: 118, fuelType: 'DIESEL', fillingType: 'FULL_TANK' });
    await waitFor(() => expect(feedCalls().length).toBeGreaterThan(before));
  });

  it('hides views the viewer is not entitled to — by flag and by role', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelComparison']));
    getUserRole.mockReturnValue('MANAGER');
    const { unmount } = renderAt('/mileage?tab=mileage');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    expect(screen.queryByRole('tab', { name: 'Mileage' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Fill-to-fill mileage')).toHaveTextContent(
      'Mileage access required',
    );
    expect(screen.queryByRole('tab', { name: 'Bill checks' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bill vs engine' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pump ledger' })).not.toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/api/mileage/model-comparison',
      expect.anything(),
    );
    unmount();

    // fuel reads are OWNER/MANAGER only
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'fuelComparison']));
    getUserRole.mockReturnValue('DRIVER');
    renderAt('/mileage?tab=live');
    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    expect(screen.queryByRole('tab', { name: 'Bill checks' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bill vs engine' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pump ledger' })).not.toBeInTheDocument();
  });

  it('shows register rounds when the org has no bill-based rounds', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'autoTrips']));
    renderAt('/mileage?tab=live&subtab=completed&from=2026-10-02&to=2026-10-05');

    expect(await screen.findByText('WB11J8562')).toBeInTheDocument();
    expect(screen.getByText('3.00 km/L')).toBeInTheDocument();
    expect(screen.getByText('Low', { selector: '.status-chip' })).toBeInTheDocument();
    expect(screen.getByText('Checked')).toBeInTheDocument();
    const call = apiClient.get.mock.calls.find(([u]) => u === '/api/reports/fuel-cycles');
    expect(call[1].params).toMatchObject({ to: '2026-10-05T18:29:59.999Z' });
    expect(call[1].params.from).toBeUndefined();
  });

  it('shows pump honesty for the hub’s dates', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=reconciliation&view=pumps&dates=90DAYS');

    expect(await screen.findByText('HP Bagnan')).toBeInTheDocument();
    expect(screen.getByText('Mostly fine')).toBeInTheDocument();
    expect(screen.getByLabelText('Fills checked')).toHaveTextContent('9');
    expect(screen.getByText('All ₹ figures are estimates.')).toBeInTheDocument();

    const call = apiClient.get.mock.calls.find(
      ([url]) => url === '/api/fuel-integrity/pump-ledger',
    );
    expect(daysBetween(call[1].params)).toBe(90);
    expect(screen.getByRole('tab', { name: 'Fills' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('where')).toHaveTextContent('tab=live&dates=90DAYS&subtab=pumps');
  });

  it('pump search comes from the hub search box', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=live&subtab=pumps&search=dankuni');

    expect(await screen.findByText('No pump matches this search')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Pump or highway' })).toHaveValue('dankuni');
  });

  it('opens old Bill vs tank links in Fills with the same dates and comparison columns', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity']));
    renderAt('/mileage?tab=reconciliation&view=tank&dates=7DAYS');

    expect(await screen.findByText('WB25V8040')).toBeInTheDocument();
    expect(within(rowOf('WB25V8040')).getByText('Bill too high')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /On bill/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /In tank/ })).toBeInTheDocument();
    expect(daysBetween(feedCalls().at(-1)[1].params)).toBe(7);
    expect(screen.getByTestId('where').textContent).toBe('/mileage?tab=live&dates=7DAYS');
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/api/fuel-comparison/records',
      expect.anything(),
    );
  });

  it('preserves the date and manufacturer scope of old Bills to check links', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    renderAt(
      '/mileage?tab=reconciliation&view=flagged&from=2026-11-01&to=2026-11-07&manufacturer=TATA',
    );

    await waitFor(() =>
      expect(feedCalls().at(-1)[1].params).toMatchObject({
        from: '2026-10-31T18:30:00.000Z',
        to: '2026-11-07T18:29:59.999Z',
        manufacturer: 'TATA',
        status: 'flagged',
        fuelType: 'DIESEL',
      }),
    );
    expect(screen.getByRole('combobox', { name: 'Result' })).toHaveValue('flagged');
    expect(screen.getByRole('button', { name: 'Fill records' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('where')).not.toHaveTextContent('reconciliation');
  });

  it('opens Pump ledger from the Fills view picker', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelIntegrity', 'vehicleActivity']));
    renderAt('/mileage?tab=live&dates=7DAYS');

    fireEvent.click(screen.getByRole('button', { name: 'Pump ledger' }));
    expect(await screen.findByText('HP Bagnan')).toBeInTheDocument();
    expect(screen.getByRole('tabpanel', { name: 'Fills' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('subtab=pumps');
    expect(screen.getByTestId('where')).toHaveTextContent('dates=7DAYS');
  });

  it('opens old engine-comparison links under Fills with their date scope', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['fuelComparison', 'vehicleActivity']));
    const original = apiClient.get.getMockImplementation();
    apiClient.get.mockImplementation((url, options) => {
      if (url === '/api/extension/status') return Promise.resolve({ data: { data: { total: 0 } } });
      if (url === '/api/extension/comparisons')
        return Promise.resolve({
          data: { data: { records: [], total: 0, totalPages: 1 } },
        });
      return original(url, options);
    });
    renderAt('/mileage?tab=reconciliation&view=ecu&from=2026-11-01&to=2026-11-07');

    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith(
        '/api/extension/comparisons',
        expect.objectContaining({
          params: expect.objectContaining({
            fromDate: '2026-10-31T18:30:00.000Z',
            toDate: '2026-11-07T18:29:59.999Z',
          }),
        }),
      ),
    );
    expect(screen.getByRole('tab', { name: 'Fills' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Bill vs engine' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('where')).toHaveTextContent('subtab=ecu');
    expect(screen.getByTestId('where')).not.toHaveTextContent('reconciliation');
  });

  it('switches between cycle-based and sensor based mileage without losing the selected dates', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    const original = apiClient.get.getMockImplementation();
    apiClient.get.mockImplementation((url, options) =>
      url === '/api/fleet-view/mileage/telematics'
        ? Promise.resolve({
            data: {
              data: {
                vehicles: [
                  {
                    registrationNumber: 'WB11J8563',
                    manufacturer: 'ASHOK LEYLAND',
                    odometerKm: 300,
                    odometerSource: 'ENGINE',
                    gpsKm: 276,
                    fuelL: 90,
                    defConsumedL: 3.6,
                    defToFuelRatioPct: 4,
                    defMatchedFuelL: 90,
                    defCoverage: 'COMPLETE',
                    defCoverageHours: 24,
                    defExpectedHours: 24,
                    kmPerL: 3.33,
                    gpsKmPerL: 3.07,
                    loadedKm: 180,
                    emptyKm: 95.5,
                    otherKm: 24.5,
                    currentLoad: {
                      state: 'LOADED',
                      since: '2026-12-07T09:00:00.000Z',
                      place: 'DANKUNI SAIDING',
                    },
                    hasData: true,
                  },
                  {
                    registrationNumber: 'WB11J8562',
                    manufacturer: 'TATA',
                    odometerKm: 100,
                    fuelL: 40,
                    kmPerL: 2.5,
                    hasData: true,
                  },
                ],
              },
            },
          })
        : original(url, options),
    );
    renderAt('/mileage?tab=mileage&from=2026-12-07&to=2026-12-07&manufacturer=ASHOK+LEYLAND');

    expect(screen.getByRole('button', { name: 'Sensor based' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      within(screen.getByRole('group', { name: 'Mileage basis' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Sensor based', 'Cycle-based']);
    expect(await screen.findByRole('columnheader', { name: /Diesel, L/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /DEF used, L/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /DEF % of diesel/ })).toBeInTheDocument();
    expect(await within(screen.getByRole('table')).findByText('3.6')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('4.00%')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Now' })).toBeInTheDocument();
    expect(await within(screen.getByRole('table')).findByText('3.33')).toBeInTheDocument();
    expect(screen.getByText('GPS 3.07')).toBeInTheDocument();
    expect(screen.getByText('GPS 276')).toBeInTheDocument();
    expect(screen.getByText('90')).toBeInTheDocument();
    expect(screen.getByText('Loaded')).toBeInTheDocument();
    expect(screen.getByText(/from DANKUNI SAIDING/)).toBeInTheDocument();
    // The one truck's bar in the table and the fleet bar in the summary card.
    expect(
      screen.getAllByRole('img', { name: 'Loaded 180 km, empty 96 km, outside trips 25 km' }),
    ).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Fleet mileage' })).toHaveTextContent('3.33');
    // One row of figures: the hub's own cards make way for the telematics ones.
    expect(screen.queryByText('Diesel spend')).not.toBeInTheDocument();
    expect(screen.queryByText('WB11J8562')).not.toBeInTheDocument();
    const telematicsReads = () =>
      apiClient.get.mock.calls.filter(([url]) => url === '/api/fleet-view/mileage/telematics');
    expect(telematicsReads()).toHaveLength(1);
    expect(telematicsReads()[0][1].params).toEqual({
      from: '2026-12-06T18:30:00.000Z',
      to: '2026-12-07T18:29:59.999Z',
      manufacturer: 'ASHOK LEYLAND',
      page: 1,
      limit: 15,
      sortBy: 'odometerKm',
      order: 'desc',
      chart: true,
    });
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/api/owner-report/fuel-trend',
      expect.anything(),
    );
    expect(screen.getByTestId('where')).not.toHaveTextContent('basis=');

    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(daysBetween(telematicsReads().at(-1)[1].params)).toBe(7));
    fireEvent.click(screen.getByRole('button', { name: 'Cycle-based' }));
    await waitFor(() =>
      expect(screen.queryByRole('columnheader', { name: /Diesel, L/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId('where')).toHaveTextContent('dates=7DAYS');
    expect(screen.getByTestId('where')).toHaveTextContent('basis=cycles');
    expect(await screen.findByText('Diesel spend')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Fleet mileage' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sensor based' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sensor based' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(await screen.findByRole('region', { name: 'Fleet mileage' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).not.toHaveTextContent('basis=');
    expect(screen.getByTestId('where')).toHaveTextContent('dates=7DAYS');
  });

  it('puts Mileage (km/L) next to Diesel and reverses sort reliably on every click', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    const original = apiClient.get.getMockImplementation();
    apiClient.get.mockImplementation((url, options) =>
      url === '/api/fleet-view/mileage/telematics'
        ? Promise.resolve({
            data: {
              data: {
                vehicles: [
                  {
                    registrationNumber: 'WB11HIGHODO',
                    manufacturer: 'TATA',
                    odometerKm: 300,
                    fuelL: 150,
                    kmPerL: 2,
                    hasData: true,
                  },
                  {
                    registrationNumber: 'WB11LOWODO',
                    manufacturer: 'TATA',
                    odometerKm: 100,
                    fuelL: 20,
                    kmPerL: 5,
                    hasData: true,
                  },
                ],
              },
            },
          })
        : original(url, options),
    );
    renderAt('/mileage?tab=mileage&from=2026-12-07&to=2026-12-07');

    const headerText = () =>
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((h) => h.textContent.trim());
    const plateOrder = () =>
      Array.from(screen.getByRole('table').querySelectorAll('.tmil-plate')).map(
        (el) => el.textContent,
      );

    await screen.findByText('WB11HIGHODO');

    // The mileage column is renamed and sits immediately right of Diesel.
    const headers = headerText();
    expect(headers).toContain('Mileage (km/L)');
    expect(headers.indexOf('Mileage (km/L)')).toBe(headers.indexOf('Diesel, L') + 1);

    // Default order: busiest (highest odometer) first.
    expect(plateOrder()).toEqual(['WB11HIGHODO', 'WB11LOWODO']);

    const mileageHeader = () => screen.getByRole('button', { name: /Mileage \(km\/L\)/ });
    // First click sorts by mileage, highest first.
    fireEvent.click(mileageHeader());
    await waitFor(() => expect(plateOrder()).toEqual(['WB11LOWODO', 'WB11HIGHODO']));
    // Second click reverses to lowest first — every click flips, no dead click.
    fireEvent.click(mileageHeader());
    await waitFor(() => expect(plateOrder()).toEqual(['WB11HIGHODO', 'WB11LOWODO']));
    // Third click flips again, proving it never sticks on one direction.
    fireEvent.click(mileageHeader());
    await waitFor(() => expect(plateOrder()).toEqual(['WB11LOWODO', 'WB11HIGHODO']));
  });

  it('By truck reads each truck’s mileage and DEF for the hub’s dates', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    apiClient.get.mockImplementation((url, opts) => {
      if (url === '/api/fleet-view/mileage') {
        if (opts?.params?.groupBy === 'truck') {
          return Promise.resolve({
            data: {
              status: 'success',
              data: {
                items: [
                  {
                    registrationNumber: 'KA01AB1234',
                    driverName: 'Ramesh Yadav',
                    from: '2026-10-02T00:00:00Z',
                    to: '2026-10-19T00:00:00Z',
                    km: 4820,
                    dieselL: 1420,
                    kmPerL: 3.4,
                    usualKmPerL: 3.2,
                    defL: 61,
                    defPctOfDiesel: 4.3,
                    defBand: { min: 3, max: 6 },
                    verdict: 'ADDS_UP',
                    verdictWhy: {
                      text: 'The diesel used matches the km driven at this truck’s usual km/L.',
                      basis: '4,820 km at 3.2 km/L',
                    },
                    source: 'RECONCILED_REGISTER',
                  },
                ],
                totals: { km: 4820, dieselL: 1420, defL: 61, kmPerL: 3.4 },
              },
            },
          });
        }
        return Promise.resolve({
          data: { status: 'success', data: { items: [], totals: {} } },
        });
      }
      return Promise.resolve({ data: { status: 'success', data: [], meta: {} } });
    });
    renderAt('/mileage?tab=mileage&basis=cycles');

    expect(await screen.findByText('KA01AB1234')).toBeInTheDocument();
    expect(within(rowOf('KA01AB1234')).getByText('3.40 km/L')).toBeInTheDocument();
    expect(within(rowOf('KA01AB1234')).getByText('Adds up')).toBeInTheDocument();
    expect(within(rowOf('KA01AB1234')).getByText('4.3%')).toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/api/mileage/fleet-overview',
      expect.anything(),
    );
    const call = apiClient.get.mock.calls.find(([u]) => u === '/api/fleet-view/mileage');
    expect(call[1].params.groupBy).toBe('truck');
    expect(daysBetween(call[1].params)).toBe(30);
    expect(screen.getByRole('button', { name: 'Full tank to full tank' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'By model' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Used vs expected' })).not.toBeInTheDocument();
  });

  it.each(['cycles', 'fleet', 'models'])(
    'keeps the hidden %s view out of Mileage and lands old links on By truck',
    async (view) => {
      useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
      renderAt(`/mileage?tab=mileage&view=${view}`);

      expect(await screen.findByRole('button', { name: 'By truck' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      for (const name of ['Reconciled cycles', 'Fleet breakdown', 'By model'])
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    },
  );
});

describe('Mileage → Used vs should use', () => {
  beforeEach(mockApi);

  it.each(['table', 'chart'])(
    'selects a truck from the empty %s prompt and shares it with the toolbar',
    async (mode) => {
      useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity', 'fuelModel']));
      renderAt(
        '/mileage?tab=mileage&view=expected&from=2026-04-13&to=2026-04-15&manufacturer=TATA',
      );
      if (mode === 'chart')
        fireEvent.click(await screen.findByRole('button', { name: 'Chart View' }));

      const picker = await screen.findByRole('combobox', { name: 'Choose a truck to compare' });
      expect(apiClient.get).not.toHaveBeenCalledWith('/api/fuel-model/expected', expect.anything());
      // Typed straight into the field: no second dropdown with its own search box.
      expect(screen.queryByRole('textbox', { name: 'Search trucks' })).not.toBeInTheDocument();
      fireEvent.focus(picker);
      fireEvent.change(picker, { target: { value: 'WB11J8562' } });
      await screen.findByRole('option', { name: /WB11J8562/ });
      fireEvent.keyDown(picker, { key: 'Enter' });

      await waitFor(() =>
        expect(screen.getByRole('combobox', { name: 'Truck' }).value).toContain('WB11J8562'),
      );
      expect(
        screen.queryByRole('combobox', { name: 'Choose a truck to compare' }),
      ).not.toBeInTheDocument();
      await waitFor(() =>
        expect(
          apiClient.get.mock.calls.filter(([url]) => url === '/api/fuel-model/expected'),
        ).toHaveLength(1),
      );
      expect(apiClient.get).toHaveBeenCalledWith(
        '/api/fuel-model/expected',
        expect.objectContaining({
          params: {
            vehicleId: 'v9',
            from: '2026-04-12T18:30:00.000Z',
            to: '2026-04-15T18:29:59.999Z',
          },
        }),
      );
      if (mode === 'chart') fireEvent.click(screen.getByRole('button', { name: 'Table View' }));
      expect(await screen.findByText('Used extra')).toBeInTheDocument();
    },
  );

  it('needs the fuelModel flag and compares one truck at a time', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity', 'fuelModel']));
    renderAt('/mileage?tab=mileage&view=expected');

    const truckSearch = await screen.findByRole('combobox', { name: 'Truck' });
    expect(truckSearch).toHaveValue('');
    // The truck list loads first; until then the field says "Loading trucks…".
    await waitFor(() =>
      expect(truckSearch).toHaveAttribute('placeholder', 'Search or choose a truck'),
    );
    expect(apiClient.get).not.toHaveBeenCalledWith('/api/fuel-model/expected', expect.anything());
    // Used as a picker: a click lists the trucks without typing anything.
    fireEvent.focus(truckSearch);
    const list = await screen.findByRole('listbox', { name: 'Matching trucks' });
    fireEvent.click(within(list).getByRole('option', { name: /WB11J8562/ }));

    expect(await screen.findByText('Used extra')).toBeInTheDocument();
    const call = apiClient.get.mock.calls.find(([u]) => u === '/api/fuel-model/expected');
    expect(call[1].params.vehicleId).toBe('v9');
  });
});

describe('Reports → Diesel Report', () => {
  beforeEach(mockApi);

  it('is the hub fill list with fuelType fixed to DIESEL, not the legacy list', async () => {
    useFeatureFlags.mockReturnValue(flagsFor([]));
    render(
      <MemoryRouter>
        <DieselRefuelReport />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    expect(feedCalls()[0][1].params.fuelType).toBe('DIESEL');
    expect(daysBetween(feedCalls()[0][1].params)).toBe(30);
    expect(apiClient.get).not.toHaveBeenCalledWith('/api/fuel-logs', expect.anything());
  });
});

describe('manufacturer scope in the mileage hub', () => {
  beforeEach(() => {
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity', 'autoTrips', 'fuelIntegrity']));
  });
  it('scopes the feed and both KPI sources, survives tabs, and clears back to All', async () => {
    renderAt('/mileage?tab=live&dates=7DAYS');
    const select = await screen.findByRole('combobox', { name: 'Manufacturer' });
    fireEvent.click(select);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Tata' })).toBeInTheDocument());
    expect(screen.queryByRole('option', { name: 'Volvo' })).not.toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole('option', { name: 'Tata' }), { pointerType: 'mouse' });
    fireEvent.click(screen.getByRole('option', { name: 'Tata' }));
    await waitFor(() => expect(feedCalls().at(-1)[1].params.manufacturer).toBe('TATA'));
    const kpi = apiClient.get.mock.calls.filter(
      ([url, options]) => url === '/api/fuel-logs/unified' && options.params.limit === 1,
    );
    expect(kpi.at(-1)[1].params.manufacturer).toBe('TATA');
    fireEvent.click(screen.getByRole('tab', { name: /Mileage/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cycle-based' }));
    expect(select).toHaveTextContent('Tata');
    expect(screen.getAllByRole('combobox', { name: 'Manufacturer' })).toHaveLength(1);
    await waitFor(() =>
      expect(
        apiClient.get.mock.calls
          .filter(([url]) => url === '/api/mileage/model-comparison')
          .at(-1)[1].params.manufacturer,
      ).toBe('TATA'),
    );
    fireEvent.click(select);
    fireEvent.pointerDown(screen.getByRole('option', { name: 'All manufacturers' }), {
      pointerType: 'mouse',
    });
    fireEvent.click(screen.getByRole('option', { name: 'All manufacturers' }));
    await waitFor(() => expect(select).toHaveTextContent('All manufacturers'));
    expect(screen.getByTestId('where')).not.toHaveTextContent('manufacturer=');
    await waitFor(() =>
      expect(screen.getByLabelText('Fill-to-fill mileage')).toHaveTextContent('3.80km/L'),
    );
  });
  it('auto-selects the only manufacturer in a fully classified fleet', async () => {
    const original = apiClient.get.getMockImplementation();
    apiClient.get.mockImplementation((url, options) =>
      url === '/api/vehicles/options'
        ? Promise.resolve({
            data: { data: [{ registrationNumber: 'WB11J8562', manufacturer: 'TATA' }] },
          })
        : original(url, options),
    );
    renderAt('/mileage?tab=live&manufacturer=VOLVO');
    const select = await screen.findByRole('combobox', { name: 'Manufacturer' });
    await waitFor(() => expect(select).toHaveTextContent('Tata'));
    await waitFor(() => expect(feedCalls().at(-1)[1].params.manufacturer).toBe('TATA'));
    fireEvent.click(select);
    const list = await screen.findByRole('listbox');
    expect(within(list).getAllByRole('option')).toHaveLength(1);
  });

  it('uses a checklist at three makes and applies both checked makes to Fills', async () => {
    const original = apiClient.get.getMockImplementation();
    apiClient.get.mockImplementation((url, options) =>
      url === '/api/vehicles/options'
        ? Promise.resolve({
            data: {
              data: ['TATA', 'ASHOK LEYLAND', 'EICHER'].map((manufacturer) => ({ manufacturer })),
            },
          })
        : original(url, options),
    );
    renderAt('/mileage?tab=live');
    const trigger = await screen.findByRole('button', { name: 'Manufacturer' });
    fireEvent.click(trigger);
    const checklist = screen.getByRole('dialog', { name: 'Select manufacturers' });
    expect(within(checklist).getAllByRole('checkbox')).toHaveLength(3);
    fireEvent.click(within(checklist).getByRole('checkbox', { name: 'Tata' }));
    fireEvent.click(within(checklist).getByRole('checkbox', { name: 'Ashok Leyland' }));
    expect(screen.getByTestId('where')).not.toHaveTextContent('manufacturer=');
    fireEvent.click(within(checklist).getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(trigger).toHaveTextContent('2 manufacturers selected'));
    await waitFor(() => {
      const makes = feedCalls().map(([, options]) => options.params.manufacturer);
      expect(makes).toContain('ASHOK LEYLAND,TATA');
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Mileage' }));
    expect(screen.getByRole('combobox', { name: 'Breakdown by manufacturer' })).toHaveValue(
      'ASHOK LEYLAND',
    );
  });

  it('restores a deep-linked maker in the interval fallback', async () => {
    renderAt('/mileage?subtab=completed&manufacturer=ASHOK+LEYLAND');
    await waitFor(() => {
      const calls = apiClient.get.mock.calls.filter(([url]) => url === '/api/mileage/intervals');
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.every(([, options]) => options.params.manufacturer === 'ASHOK LEYLAND')).toBe(
        true,
      );
    });
  });
  it('passes the shared picked dates to completed full-tank cycles', async () => {
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?subtab=completed&from=2026-11-01&to=2026-11-07');
    await waitFor(() => {
      const calls = apiClient.get.mock.calls.filter(
        ([url, opts]) => url === '/api/mileage/intervals' && opts.params.limit > 1,
      );
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.at(-1)[1].params).toMatchObject({
        from: '2026-10-31T18:30:00.000Z',
        to: '2026-11-07T18:29:59.999Z',
        status: 'COMPLETED',
      });
    });
  });
});

describe('bill approval placement', () => {
  it('does not render the bills to confirm card', () => {
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?tab=live');
    expect(screen.queryByText('Bills to confirm')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add fuel record' }));
    expect(screen.getByRole('button', { name: /Add bill photo/ })).toBeInTheDocument();
  });
});

describe('WhatsApp chat upload on the mileage page', () => {
  it('offers the upload to people who can edit bills', async () => {
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'Add fuel record' }));
    expect(screen.getByRole('button', { name: /Upload WhatsApp chat/ })).toBeInTheDocument();
  });

  it('keeps the upload away from people who cannot edit bills', async () => {
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    getUserRole.mockReturnValue('DRIVER');
    renderAt('/mileage?tab=live');

    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    expect(screen.queryByRole('button', { name: 'Add fuel record' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Upload WhatsApp chat/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add bill photo/ })).not.toBeInTheDocument();
  });

  it('opens the shared upload dialog without leaving the mileage page', async () => {
    chatUpload.reset();
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?tab=live');
    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));

    fireEvent.click(screen.getByRole('button', { name: 'Add fuel record' }));
    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp chat/ }));

    expect(chatUpload.getState().dialogOpen).toBe(true);
    expect(screen.getByTestId('where').textContent).toBe('/mileage?tab=live');
  });

  it('reads the list again after a chat has been imported', async () => {
    chatUpload.reset();
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    apiClient.post.mockResolvedValue({
      data: { status: 'success', jobId: 'job-1', data: { jobId: 'job-1' } },
    });
    renderAt('/mileage?tab=live');
    await waitFor(() => expect(screen.getAllByText('WB25V8040').length).toBeGreaterThan(0));
    const before = feedCalls().length;

    chatUpload.startUpload(new File(['zip'], 'chat.zip', { type: 'application/zip' }));

    await waitFor(() => expect(feedCalls().length).toBeGreaterThan(before));
  });

  it('groups the three entry methods behind one action and keeps search in the table', async () => {
    mockApi();
    useFeatureFlags.mockReturnValue(flagsFor(['vehicleActivity']));
    renderAt('/mileage?tab=live');

    const search = await screen.findByRole('searchbox');
    expect(search.closest('[role="tabpanel"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Add bill photo' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add fuel record' }));
    const menu = screen.getByRole('dialog');
    expect(within(menu).getByRole('button', { name: 'Add bill photo' })).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: 'Upload WhatsApp chat' })).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Enter by hand' })).toBeInTheDocument();
  });
});
