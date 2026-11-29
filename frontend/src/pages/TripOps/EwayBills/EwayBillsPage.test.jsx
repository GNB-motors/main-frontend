import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripOpsService from '../../../services/TripOpsService';
import EwayBillsPage from './EwayBillsPage';

const flags = { gstIntegration: true, tripLoads: true };
vi.mock('../../../contexts/FeatureFlagsContext.jsx', () => ({
  useFeatureFlags: () => ({ ready: true, isEnabled: (key) => flags[key] === true }),
}));
vi.mock('../../../contexts/BranchContext.jsx', () => ({
  useActiveBranch: () => ({ branches: [{ _id: 'b1', name: 'Durgapur' }] }),
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('../../../services/vehicleListService', () => ({ getVehicleList: vi.fn(async () => []) }));
vi.mock('../../../services/AutoTripService', () => ({
  default: { list: vi.fn(async () => ({ items: [] })) },
}));
vi.mock('../../../services/TripOpsService', () => ({
  default: {
    gstBranches: vi.fn(),
    syncGstBranch: vi.fn(),
    listEwbs: vi.fn(),
    attachEwb: vi.fn(),
    ignoreEwb: vi.fn(),
    unlinkedLoads: vi.fn(),
    linkLoad: vi.fn(),
    listPasses: vi.fn(),
  },
}));

const branch = {
  _id: 'b1',
  name: 'Durgapur',
  gstin: '19AAPFU0939F1Z1',
  setup: { state: 'READY', missing: [] },
  sync: {
    status: 'AUTH_FAILED',
    lastError: 'Invalid credentials',
    lastAttemptAt: '2026-11-29T04:00:00Z',
  },
  canSync: true,
};
const ewb = {
  _id: 'e1',
  ewbNumber: '331234567890',
  ewbDate: '2026-11-28T06:00:00Z',
  validUpto: '2026-12-10T06:00:00Z',
  transporterGstin: '19AAPFU0939F1Z1',
  branch: { _id: 'b1', name: 'Durgapur' },
  vehicleNumber: 'WB11J7362',
  fromPlace: 'Durgapur',
  toPlace: 'Asansol',
  matchStatus: 'SUGGESTED',
  suggestedTrip: {
    key: 'trip-1',
    pickupAt: '2026-11-28T05:00:00Z',
    pickupName: 'Plant A',
    dropName: 'Site B',
  },
};
const erpLinked = {
  ...ewb,
  _id: 'e2',
  ewbNumber: '331200000001',
  matchStatus: 'LINKED',
  matchedConsignmentId: 'c1',
  suggestedTrip: null,
};

function renderPage(path = '/trip-ops/eway-bills') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <EwayBillsPage />
    </MemoryRouter>,
  );
}

describe('E-way Bills page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.gstIntegration = true;
    flags.tripLoads = true;
    TripOpsService.gstBranches.mockResolvedValue({ branches: [branch] });
    TripOpsService.listEwbs.mockResolvedValue({ items: [ewb, erpLinked], nextCursor: null });
    TripOpsService.unlinkedLoads.mockResolvedValue({ items: [], nextCursor: null });
    TripOpsService.listPasses.mockResolvedValue({ items: [], nextCursor: null });
  });

  it('shows each branch with its GSTIN and a refused login', async () => {
    renderPage();
    expect(
      await screen.findByText('19AAPFU0939F1Z1', { selector: '.ewb-branch-gstin' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Portal login refused')).toBeInTheDocument();
    expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
  });

  it('lists bills with source branch and GSTIN, and an ERP link read-only', async () => {
    renderPage();
    const row = (await screen.findByText('331234567890')).closest('tr');
    expect(within(row).getByText('Durgapur', { selector: 'td' })).toBeInTheDocument();
    expect(within(row).getByText('Trip suggested')).toBeInTheDocument();
    const erpRow = screen.getByText('331200000001').closest('tr');
    expect(within(erpRow).getByText('Linked on ERP')).toBeInTheDocument();
    expect(within(erpRow).queryByRole('button', { name: /Attach/ })).toBeNull();
    expect(TripOpsService.listEwbs).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'UNMATCHED,SUGGESTED', limit: 50 }),
      expect.anything(),
    );
  });

  it('attaches to the suggested trip in one click and drops it from review', async () => {
    TripOpsService.attachEwb.mockResolvedValue({
      ewb: { ...ewb, matchStatus: 'LINKED', tripLoadId: 'l1' },
    });
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Attach e-way bill 331234567890 to the suggested trip',
      }),
    );
    await waitFor(() =>
      expect(TripOpsService.attachEwb).toHaveBeenCalledWith(
        { id: 'e1', tripKey: 'trip-1' },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(screen.queryByText('331234567890')).toBeNull());
  });

  it('ignores a bill with a reason', async () => {
    TripOpsService.ignoreEwb.mockResolvedValue({ ewb: { ...ewb, matchStatus: 'IGNORED' } });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ignore e-way bill 331234567890' }));
    fireEvent.change(screen.getByLabelText('Reason (optional)'), {
      target: { value: 'Not our truck' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ignore bill' }));
    await waitFor(() =>
      expect(TripOpsService.ignoreEwb).toHaveBeenCalledWith(
        { id: 'e1', reason: 'Not our truck' },
        expect.anything(),
      ),
    );
  });

  it('filters the bills to one branch from its card', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Only this branch →' }));
    await waitFor(() =>
      expect(TripOpsService.listEwbs).toHaveBeenLastCalledWith(
        expect.objectContaining({ branchId: 'b1' }),
        expect.anything(),
      ),
    );
  });

  it('hides the bill tab and strip when GST is off, keeping loads and passes', async () => {
    flags.gstIntegration = false;
    renderPage();
    expect(await screen.findByText('Every load is on a trip')).toBeInTheDocument();
    expect(screen.queryByText('Branch GST setup')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Passes' })).toBeInTheDocument();
    expect(TripOpsService.gstBranches).not.toHaveBeenCalled();
  });

  it('links an unlinked load to a candidate trip with its rev', async () => {
    TripOpsService.unlinkedLoads.mockResolvedValue({
      items: [
        {
          _id: 'l9',
          rev: 3,
          vehicleReg: 'WB11J7362',
          refAt: '2026-11-28T05:00:00Z',
          candidates: [
            {
              autoTripKey: 'k1',
              pickupAt: '2026-11-28T04:00:00Z',
              pickupName: 'Plant A',
              dropName: 'Site B',
            },
            {
              autoTripKey: 'k2',
              pickupAt: '2026-11-28T12:00:00Z',
              pickupName: 'Plant A',
              dropName: 'Site C',
            },
          ],
        },
      ],
      nextCursor: null,
    });
    TripOpsService.linkLoad.mockResolvedValue({ load: { _id: 'l9' } });
    renderPage('/trip-ops/eway-bills?tab=unlinked');
    const buttons = await screen.findAllByRole('button', { name: /Link this load to the trip/ });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[1]);
    await waitFor(() =>
      expect(TripOpsService.linkLoad).toHaveBeenCalledWith(
        { id: 'l9', rev: 3, tripKey: 'k2' },
        expect.anything(),
      ),
    );
  });

  it('says the GST feature is not switched on when the strip answers 404', async () => {
    TripOpsService.gstBranches.mockRejectedValue({ status: 404 });
    TripOpsService.listEwbs.mockRejectedValue({ status: 404 });
    renderPage();
    expect(
      await screen.findByText('GST e-way bills are not switched on for your organisation'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('E-way bills are not switched on for your organisation'),
    ).toBeInTheDocument();
  });
});
