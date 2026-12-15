import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, cleanup, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AutoTripDetailPage from '../../AutoTrips/AutoTripDetailPage';
import AutoTripService from '../../../services/AutoTripService';
import TripOpsService from '../../../services/TripOpsService';
import TripDetailService from './TripDetailService';

vi.mock('../../../services/AutoTripService', () => ({
  default: {
    get: vi.fn(),
    track: vi.fn(),
    tolls: vi.fn(),
    fuelSummary: vi.fn(),
    idling: vi.fn(),
    confirm: vi.fn(),
    drop: vi.fn(),
    dismiss: vi.fn(),
  },
}));
vi.mock('../../../services/TripOpsService', () => ({
  default: {
    tripLoads: vi.fn(),
    tripPnl: vi.fn(),
    packStatus: vi.fn(),
    listCosts: vi.fn(),
    deleteTripCost: vi.fn(),
    updateTripCost: vi.fn(),
    addTripCost: vi.fn(),
    createLoad: vi.fn(),
    updateLoad: vi.fn(),
    resolveRate: vi.fn(),
    listTags: vi.fn(),
    gateEvents: vi.fn(),
    unlinkLoad: vi.fn(),
  },
}));
vi.mock('./TripDetailService', () => ({
  default: { listParties: vi.fn(), putFile: vi.fn() },
}));
vi.mock('../../../services/RoadService', () => ({
  default: { getRoadTrailIfEnabled: vi.fn().mockResolvedValue(null) },
}));
vi.mock('../../../services/RouteHubService', () => ({
  default: { getDeviationEvents: vi.fn().mockResolvedValue({ records: [] }) },
}));
vi.mock('../../../services/fleetViewService.js', () => ({
  getWhereNext: vi.fn().mockResolvedValue(null),
}));
vi.mock('../../../utils/session.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getUserRole: () => 'OWNER',
}));
vi.mock('../../../contexts/FeatureFlagsContext.jsx', () => ({
  useFeatureFlags: () => ({
    ready: true,
    isEnabled: (key) => ['tripLoads', 'tripCosts', 'gstIntegration'].includes(key),
  }),
}));
vi.mock('../../AutoTrips/AutoTripReplay', () => ({ default: () => <div>Replay map</div> }));
vi.mock('../../Sap/RouteSapCard', () => ({ default: () => null }));

const trip = {
  _id: 'trip-1',
  key: 'WB11F4262|2026-11-02T19:38:00Z',
  registrationNumber: 'WB11F4262',
  vehicleId: 'veh-1',
  status: 'COMPLETE',
  flags: [],
  pickup: {
    name: 'AMBUJA PLANT',
    arrivedAt: '2026-11-02T19:38:00Z',
    departedAt: '2026-11-02T23:39:07Z',
  },
  drop: { name: 'NIMPURA', source: 'LABELLED_PLACE', arrivedAt: '2026-11-03T02:40:01Z' },
  extraDrops: [],
  km: { laden: 117 },
  durations: { ladenMin: 180 },
  stops: [],
  routeStops: [],
};

const load = {
  _id: 'load-1',
  rev: 2,
  status: 'DELIVERED',
  vehicleId: 'veh-1',
  vehicleReg: 'WB11F4262',
  trip: { autoTripKey: trip.key, linkedBy: 'AUTO', confidence: 0.9 },
  material: { text: 'Cement' },
  loaded: { qty: 24.5, unit: 'MT', source: 'WEIGHMENT' },
  delivered: { qty: 24, unit: 'MT', source: 'POD' },
  shortage: { shortage: 0.5, gain: null, unit: 'MT' },
  freight: { value: 20090, basis: 'ACTUAL' },
  tonnes: 24,
  rate: { amount: 820, unit: 'PER_MT', source: 'RATE_CARD' },
  parties: { freightPayer: { name: 'Ambuja Cements' } },
  docs: [],
  ewbs: [
    {
      _id: 'e1',
      number: '381234567890',
      validUpto: '2026-11-05T00:00:00Z',
      vehicleOnEwb: 'WB11A1111',
    },
  ],
  passes: [],
  authorisations: [],
  pod: { receivedAt: '2026-11-03T05:00:00Z', deliveredQty: 24 },
};

function open(path = '/auto-trips/trip-1') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/auto-trips/:id" element={<AutoTripDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  AutoTripService.get.mockResolvedValue(trip);
  AutoTripService.track.mockResolvedValue({ points: [] });
  AutoTripService.tolls.mockResolvedValue(null);
  AutoTripService.fuelSummary.mockResolvedValue(null);
  AutoTripService.idling.mockResolvedValue(null);
  TripOpsService.tripLoads.mockResolvedValue({ trip: { key: trip.key }, loads: [load] });
  TripOpsService.tripPnl.mockResolvedValue({
    revenue: { value: null, basis: 'UNKNOWN', missing: ['rate'] },
    costs: [
      { tag: { path: 'COST/TOLL', label: 'Toll' }, amount: { value: 5000, basis: 'ACTUAL' } },
    ],
    totalCost: { value: 5000, basis: 'ACTUAL' },
    margin: { value: -5000, basis: 'ACTUAL' },
    perKm: { value: null, basis: 'UNKNOWN' },
  });
  TripOpsService.packStatus.mockResolvedValue({
    pack: { name: 'Cement', source: 'DEFAULT' },
    beforeGateOut: [{ kind: { path: 'DOC_KIND/EWB', label: 'E-way bill' }, present: true }],
    atDelivery: [
      { kind: { path: 'DOC_KIND/POD', label: 'POD' }, present: false },
      { kind: { path: 'DOC_KIND/LR', label: 'LR' }, present: false },
    ],
    missingCount: 2,
  });
  TripOpsService.listCosts.mockResolvedValue({
    items: [
      {
        _id: 'c1',
        rev: 0,
        amount: 5000,
        expenseDate: '2026-11-03T00:00:00Z',
        tags: [{ path: 'COST/TOLL', label: 'Toll' }],
      },
    ],
    nextCursor: null,
  });
  TripOpsService.listTags.mockResolvedValue({ tags: [] });
  TripOpsService.gateEvents.mockResolvedValue({ events: [] });
  TripDetailService.listParties.mockResolvedValue([{ _id: 'p1', name: 'Ambuja Cements' }]);
});

it('puts the trip’s operations figures in the header strip, unknown margin as a dash', async () => {
  open();
  const header = (await screen.findByRole('heading', { name: 'WB11F4262' })).closest('.tdx-head');
  const strip = header.querySelector('.tdx-kpis');
  await waitFor(() => expect(within(strip).getByText('₹20,090')).toBeInTheDocument());
  expect(within(strip).getByText('24 t')).toBeInTheDocument();
  expect(within(strip).getByText('₹5,000')).toBeInTheDocument();
  expect(within(strip).getByText('Missing: revenue')).toBeInTheDocument();
  await waitFor(() => expect(within(strip).getByText('2')).toBeInTheDocument());
  // The notice strip names what needs doing.
  expect(
    within(header).getByText(/381234567890 names WB11A1111, not this truck/),
  ).toBeInTheDocument();
  expect(within(header).getByText('2 papers missing from the document pack.')).toBeInTheDocument();
  // Every /trips route is called with the trip key, not its id.
  expect(TripOpsService.tripLoads).toHaveBeenCalledWith(trip.key, expect.anything());
});

it('shows a dash for unavailable papers instead of an endless skeleton when a trip has no loads', async () => {
  TripOpsService.tripLoads.mockResolvedValue({ trip: { key: trip.key }, loads: [] });
  open();
  const header = (await screen.findByRole('heading', { name: 'WB11F4262' })).closest('.tdx-head');
  await waitFor(() =>
    expect(within(header).getByRole('button', { name: /^Loads: 0\./ })).toBeInTheDocument(),
  );
  expect(within(header).getByRole('button', { name: /^Papers missing: —\./ })).toBeInTheDocument();
  expect(TripOpsService.packStatus).not.toHaveBeenCalled();
});

it('says the papers are partial when the trip has more loads than the page checks', async () => {
  const many = Array.from({ length: 11 }, (_, i) => ({ ...load, _id: `load-${i}` }));
  TripOpsService.tripLoads.mockResolvedValue({ trip: { key: trip.key }, loads: many });
  open();
  const header = (await screen.findByRole('heading', { name: 'WB11F4262' })).closest('.tdx-head');
  await waitFor(() =>
    expect(within(header).getByText('Document pack not checked on 1 load.')).toBeInTheDocument(),
  );
  expect(
    within(header).getByText('At least 20 papers missing from the document pack.'),
  ).toBeInTheDocument();
  expect(TripOpsService.packStatus).toHaveBeenCalledTimes(10);
});

it('keeps the Trip cost card until the trip P&L answers, then lets the P&L replace it', async () => {
  let answer;
  TripOpsService.tripPnl.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  open();
  expect(await screen.findByRole('heading', { name: 'Trip cost' })).toBeInTheDocument();
  answer({
    revenue: { value: null, basis: 'UNKNOWN', missing: ['rate'] },
    costs: [],
    totalCost: { value: 0, basis: 'ACTUAL' },
    margin: { value: null, basis: 'UNKNOWN' },
    perKm: { value: null, basis: 'UNKNOWN' },
  });
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: 'Trip cost' })).not.toBeInTheDocument(),
  );
});

it('keeps the Trip cost card when the trip P&L is not available yet', async () => {
  TripOpsService.tripPnl.mockRejectedValue(
    Object.assign(new Error('Not found'), { response: { status: 404 } }),
  );
  open();
  expect(await screen.findByRole('heading', { name: 'Trip cost' })).toBeInTheDocument();
});

it('retries a failed loads read independently from the trip P&L read', async () => {
  TripOpsService.tripLoads
    .mockRejectedValueOnce(new Error('Loads temporarily unavailable'))
    .mockResolvedValueOnce({ trip: { key: trip.key }, loads: [load] });

  open();
  fireEvent.click(await screen.findByRole('tab', { name: /^Loads/ }));
  const retry = await screen.findByRole('button', { name: 'Try again' });
  fireEvent.click(retry);

  expect(await screen.findByText('Cement')).toBeInTheDocument();
  expect(TripOpsService.tripLoads).toHaveBeenCalledTimes(2);
  expect(TripOpsService.tripPnl).toHaveBeenCalledTimes(1);
});

it('opens the Loads tab from a tile and shows the load with its rate and shortage', async () => {
  open();
  const header = (await screen.findByRole('heading', { name: 'WB11F4262' })).closest('.tdx-head');
  fireEvent.click(await within(header).findByRole('button', { name: /^Freight:/ }));
  expect(await screen.findByText('₹820 per tonne · from the rate card')).toBeInTheDocument();
  expect(screen.getByText('0.5 MT')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Loads/ })).toHaveAttribute('aria-selected', 'true');
});

it('shows the rate that will apply while adding a load, and sends it with the trip key', async () => {
  TripOpsService.resolveRate.mockResolvedValue({
    found: true,
    rate: 820,
    unit: 'PER_MT',
    rateCardId: 'rc1',
    matchedOn: 'PARTY_MATERIAL',
  });
  TripOpsService.createLoad.mockResolvedValue({ load, warnings: [] });
  open('/auto-trips/trip-1?tab=loads');
  fireEvent.click(await screen.findByRole('button', { name: 'Add load' }));
  const payer = await screen.findByLabelText('Freight payer in Masters');
  fireEvent.change(payer, { target: { value: 'p1' } });
  expect(
    await screen.findByText(
      'Rate that will apply: ₹820 per tonne · rate card for this payer and material.',
    ),
  ).toBeInTheDocument();
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add load' }));
  await waitFor(() => expect(TripOpsService.createLoad).toHaveBeenCalled());
  expect(TripOpsService.createLoad.mock.calls[0][0]).toMatchObject({
    tripKey: trip.key,
    vehicleId: 'veh-1',
    rate: { amount: 820, source: 'RATE_CARD', rateCardId: 'rc1' },
    parties: { freightPayer: { partyId: 'p1', name: 'Ambuja Cements' } },
  });
});

it('keeps margin unknown without revenue, and undoes a deleted cost', async () => {
  TripOpsService.deleteTripCost.mockResolvedValue({ deleted: true, costId: 'c1' });
  TripOpsService.updateTripCost.mockResolvedValue({ cost: { _id: 'c1' } });
  open('/auto-trips/trip-1?tab=costs');
  const pnl = (await screen.findByRole('heading', { name: 'Trip P&L' })).closest('.tops-card');
  await waitFor(() =>
    expect(within(pnl).getAllByText('Missing: revenue').length).toBeGreaterThan(0),
  );
  expect(within(pnl).queryByText('−₹5,000')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() =>
    expect(TripOpsService.updateTripCost).toHaveBeenCalledWith(
      { tripKey: trip.key, costId: 'c1', restore: true },
      expect.anything(),
    ),
  );
});

it('lists the document pack and offers Part-B for a bill that names another truck', async () => {
  open('/auto-trips/trip-1?tab=papers');
  const pack = (await screen.findByRole('heading', { name: /Document pack/ })).closest(
    '.tops-card',
  );
  await waitFor(() => expect(within(pack).getByText('2 missing')).toBeInTheDocument());
  expect(
    within(pack).getByText('Cement · starting pack until your own is saved'),
  ).toBeInTheDocument();
  expect(await screen.findByText('Not this truck')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Update Part-B' })).toBeInTheDocument();
});
