import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import AutoTripService from '../../../services/AutoTripService';
import TripOpsService from '../../../services/TripOpsService';
import EwayBillsPage from './EwayBillsPage';

const flags = { gstIntegration: true, tripLoads: true };
vi.mock('../../../contexts/FeatureFlagsContext.jsx', () => ({
  useFeatureFlags: () => ({ ready: true, isEnabled: (key) => flags[key] === true }),
}));
// The header's location switcher: activeBranch null = enterprise view (All locations).
const { location } = vi.hoisted(() => ({ location: { activeBranch: null } }));
vi.mock('../../../contexts/BranchContext.jsx', () => ({
  useActiveBranch: () => ({
    branches: [
      { _id: 'b1', name: 'Durgapur' },
      { _id: 'b2', name: 'Asansol' },
    ],
    activeBranch: location.activeBranch,
  }),
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('../../../services/vehicleListService', () => ({ getVehicleList: vi.fn(async () => []) }));
vi.mock('../../../services/AutoTripService', () => ({
  default: { list: vi.fn(async () => ({ items: [] })) },
}));
vi.mock('../../../services/TripOpsService', () => ({
  default: {
    gstBranches: vi.fn(),
    gstBranchStatus: vi.fn(),
    syncGstBranch: vi.fn(),
    listEwbs: vi.fn(),
    attachEwb: vi.fn(),
    ignoreEwb: vi.fn(),
    unlinkedLoads: vi.fn(),
    linkLoad: vi.fn(),
    listPasses: vi.fn(),
    tripLoads: vi.fn(),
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
const branchB = {
  _id: 'b2',
  name: 'Asansol',
  gstin: '19AAACR5055K1Z5',
  setup: { state: 'READY', missing: [] },
  sync: { status: 'OK', lastOkAt: '2026-11-29T04:00:00Z' },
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
  afterEach(() => vi.useRealTimers());

  beforeEach(() => {
    vi.clearAllMocks();
    flags.gstIntegration = true;
    flags.tripLoads = true;
    location.activeBranch = null;
    TripOpsService.gstBranches.mockResolvedValue({ branches: [branch, branchB] });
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

  it('asks which load when the trip has several, then attaches to that one', async () => {
    TripOpsService.attachEwb.mockRejectedValueOnce({
      status: 409,
      body: { data: { loadIds: ['l1', 'l2'] } },
    });
    TripOpsService.attachEwb.mockResolvedValueOnce({ ewb: { ...ewb, matchStatus: 'LINKED' } });
    TripOpsService.tripLoads.mockResolvedValue({
      loads: [
        { _id: 'l1', material: { text: 'Coal' } },
        { _id: 'l2', material: { text: 'Fly ash' } },
      ],
    });
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Attach e-way bill 331234567890 to the suggested trip',
      }),
    );
    const submit = await screen.findByRole('button', { name: 'Attach to load' });
    expect(submit).toBeDisabled();
    fireEvent.click(await screen.findByRole('button', { name: 'Load 2 · Fly ash' }));
    fireEvent.click(submit);
    await waitFor(() => expect(TripOpsService.attachEwb).toHaveBeenCalledTimes(2));
    expect(TripOpsService.tripLoads).toHaveBeenCalledWith('trip-1', expect.anything());
    const [first, second] = TripOpsService.attachEwb.mock.calls;
    expect(second[0]).toEqual({ id: 'e1', loadId: 'l2' });
    // Another choice is another request, never a repeat of the refused one.
    expect(second[1].idempotencyKey).not.toBe(first[1].idempotencyKey);
    expect(toast.error).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('331234567890')).toBeNull());
  });

  it('can put the bill on a new load of the same trip', async () => {
    TripOpsService.attachEwb.mockRejectedValueOnce({
      status: 409,
      body: { data: { loadIds: ['l1', 'l2'] } },
    });
    TripOpsService.attachEwb.mockResolvedValueOnce({ ewb: { ...ewb, matchStatus: 'LINKED' } });
    TripOpsService.tripLoads.mockResolvedValue({ loads: [{ _id: 'l1' }, { _id: 'l2' }] });
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Attach e-way bill 331234567890 to the suggested trip',
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'A new load for this bill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Attach to load' }));
    await waitFor(() =>
      expect(TripOpsService.attachEwb).toHaveBeenLastCalledWith(
        { id: 'e1', tripKey: 'trip-1', newLoad: true },
        expect.anything(),
      ),
    );
  });

  it('a bill with no truck: type the truck, pick its trip', async () => {
    TripOpsService.listEwbs.mockResolvedValue({
      items: [{ ...ewb, vehicleNumber: null, matchStatus: 'UNMATCHED', suggestedTrip: null }],
      nextCursor: null,
    });
    TripOpsService.attachEwb.mockResolvedValue({ ewb: { ...ewb, matchStatus: 'LINKED' } });
    AutoTripService.list.mockResolvedValue({
      items: [{ key: 'trip-7', pickupName: 'Plant A', dropName: 'Site B' }],
    });
    renderPage();
    const row = (await screen.findByText('331234567890')).closest('tr');
    fireEvent.click(within(row).getByRole('button', { name: /Attach/ }));
    expect(await screen.findByText(/The bill names no truck/)).toBeInTheDocument();
    expect(AutoTripService.list).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Truck to look for'), {
      target: { value: 'WB11J7362' },
    });
    await waitFor(() =>
      expect(AutoTripService.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'WB11J7362' }),
        expect.anything(),
      ),
    );
    const dialog = screen.getByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: /^Attach/ });
    fireEvent.click(await within(dialog).findByRole('button', { name: /Plant A/ }));
    expect(submit).toBeEnabled();
    // Another truck: the trip picked for the first one must not go along unseen.
    fireEvent.change(screen.getByLabelText('Truck to look for'), {
      target: { value: 'WB11J736' },
    });
    expect(submit).toBeDisabled();
    fireEvent.click(await within(dialog).findByRole('button', { name: /Plant A/ }));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(TripOpsService.attachEwb).toHaveBeenCalledWith(
        { id: 'e1', tripKey: 'trip-7' },
        expect.anything(),
      ),
    );
  });

  it('offers no Attach on a cancelled bill', async () => {
    TripOpsService.listEwbs.mockResolvedValue({
      items: [{ ...ewb, ewbStatus: 'CNL' }],
      nextCursor: null,
    });
    renderPage();
    const row = (await screen.findByText('331234567890')).closest('tr');
    expect(within(row).getByText('Cancelled')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Attach/ })).toBeNull();
    expect(within(row).getByRole('button', { name: /Ignore/ })).toBeInTheDocument();
  });

  it('requires another trip choice after changing the truck of a suggested bill', async () => {
    AutoTripService.list.mockResolvedValue({
      items: [{ key: 'trip-7', pickupName: 'Other plant', dropName: 'Other site' }],
    });
    renderPage();
    const row = (await screen.findByText(ewb.ewbNumber)).closest('tr');
    fireEvent.click(
      within(row).getByRole('button', { name: `Attach e-way bill ${ewb.ewbNumber} to a trip` }),
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.click(await within(dialog).findByRole('button', { name: /Other plant/ }));
    fireEvent.change(screen.getByLabelText('Truck to look for'), {
      target: { value: 'WB11X9999' },
    });
    const attach = within(dialog).getByRole('button', { name: 'Attach to trip' });
    expect(attach).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: /Suggested/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    fireEvent.click(attach);
    expect(TripOpsService.attachEwb).not.toHaveBeenCalled();
    fireEvent.click(await within(dialog).findByRole('button', { name: /Other plant/ }));
    TripOpsService.attachEwb.mockResolvedValue({ ewb: { ...ewb, matchStatus: 'LINKED' } });
    fireEvent.click(attach);
    await waitFor(() =>
      expect(TripOpsService.attachEwb).toHaveBeenCalledWith(
        { id: ewb._id, tripKey: 'trip-7' },
        expect.anything(),
      ),
    );
  });

  it('Sync now: says a long pull is still running, not that it is done', async () => {
    TripOpsService.gstBranches.mockResolvedValue({ branches: [branchB] });
    TripOpsService.syncGstBranch.mockResolvedValue({ running: true });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(expect.stringContaining('still pulling')),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each(['OK', 'FAILED'])(
    'refreshes the branch and bills when a background pull finishes with %s',
    async (status) => {
      TripOpsService.gstBranches.mockResolvedValue({ branches: [branchB] });
      TripOpsService.syncGstBranch.mockResolvedValue({ running: true });
      const finished = {
        ...branchB,
        sync: {
          status,
          lastAttemptAt: '2026-12-30T06:00:00Z',
          lastPulled: 12,
          lastNew: 3,
          lastError: status === 'FAILED' ? 'The provider could not finish the pull.' : null,
        },
      };
      TripOpsService.gstBranchStatus.mockImplementation(async () => {
        TripOpsService.gstBranches.mockResolvedValue({ branches: [finished] });
        return { branch: finished };
      });
      renderPage();
      const syncButton = await screen.findByRole('button', { name: 'Sync now' });
      vi.useFakeTimers();
      await act(async () => {
        fireEvent.click(syncButton);
      });
      expect(TripOpsService.gstBranches).toHaveBeenCalledTimes(2);
      const before = TripOpsService.listEwbs.mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(TripOpsService.gstBranchStatus).toHaveBeenCalledWith('b2', expect.any(AbortSignal));
      expect(TripOpsService.listEwbs.mock.calls.length).toBeGreaterThan(before);
      expect(screen.getByText('12 (3 new)')).toBeInTheDocument();
      if (status === 'FAILED')
        expect(screen.getByText(finished.sync.lastError)).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20000);
      });
      expect(TripOpsService.gstBranchStatus).toHaveBeenCalledTimes(1);
      expect(TripOpsService.syncGstBranch).toHaveBeenCalledTimes(1);
    },
  );

  it('says when pulls are switched off at GNB, and offers no Sync now', async () => {
    TripOpsService.gstBranches.mockResolvedValue({
      branches: [{ ...branchB, integrationOn: false }],
    });
    renderPage();
    expect(await screen.findByText('Switched off at GNB')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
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
    fireEvent.click((await screen.findAllByRole('button', { name: 'Only this branch →' }))[0]);
    await waitFor(() =>
      expect(TripOpsService.listEwbs).toHaveBeenLastCalledWith(
        expect.objectContaining({ branchId: 'b1' }),
        expect.anything(),
      ),
    );
  });

  it('shows every tab and the branch strip on trip access, even with the old org flags off', async () => {
    flags.gstIntegration = false;
    flags.tripLoads = false;
    renderPage();
    for (const name of ['E-way bills', 'Unlinked loads', 'Passes']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
    await waitFor(() => expect(TripOpsService.gstBranches).toHaveBeenCalled());
  });

  it('enterprise view: every branch, All locations, and a card can filter to one branch', async () => {
    renderPage();
    expect(screen.getByText('All locations')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Durgapur' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Asansol' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Only this branch →' })).toHaveLength(2);
  });

  it('branch view: only the selected location, its bills, and nothing to pick', async () => {
    location.activeBranch = { _id: 'b2', name: 'Asansol' };
    renderPage();
    expect(screen.getByText('Asansol', { selector: '.tops-pill' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Asansol' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Durgapur' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Only this branch →' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show all branches' })).toBeNull();
    await waitFor(() =>
      expect(TripOpsService.listEwbs).toHaveBeenLastCalledWith(
        expect.objectContaining({ branchId: 'b2' }),
        expect.anything(),
      ),
    );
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

  it('says a 404 is not available yet, without asking anyone to switch it on', async () => {
    TripOpsService.gstBranches.mockRejectedValue({ status: 404 });
    TripOpsService.listEwbs.mockRejectedValue({ status: 404 });
    renderPage();
    expect(await screen.findByText('Branch GST setup is not available yet')).toBeInTheDocument();
    expect(await screen.findByText('E-way bills are not available yet')).toBeInTheDocument();
    expect(screen.queryByText(/switched on|GNB contact/)).toBeNull();
  });
});
