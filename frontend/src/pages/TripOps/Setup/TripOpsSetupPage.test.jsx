import { beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripOpsSetupPage from './TripOpsSetupPage';
import TripOpsService from '../../../services/TripOpsService';

vi.mock('../../../services/TripOpsService', () => ({
  default: {
    listRateCards: vi.fn(),
    resolveRate: vi.fn(),
    documentPacks: vi.fn(),
    listTags: vi.fn(),
    updateTag: vi.fn(),
    createTag: vi.fn(),
  },
}));
const { flags } = vi.hoisted(() => ({ flags: { current: {} } }));
vi.mock('../../../contexts/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({ isEnabled: (key) => flags.current[key] === true, ready: true }),
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function open(entry = '/trip-ops/setup') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <TripOpsSetupPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  flags.current = { tripLoads: true };
  TripOpsService.listRateCards.mockResolvedValue({
    items: [
      {
        _id: 'r1',
        party: { name: 'Ultratech' },
        rate: 840,
        unit: 'PER_MT',
        effectiveFrom: '2026-11-01T00:00:00Z',
        status: 'ACTIVE',
      },
    ],
    nextCursor: null,
  });
  TripOpsService.documentPacks.mockResolvedValue({
    packs: [
      {
        source: 'DEFAULT',
        name: 'Coal',
        materialPath: 'MATERIAL/COAL',
        beforeGateOut: ['DOC_KIND/DO'],
        atDelivery: ['DOC_KIND/POD'],
      },
    ],
  });
  TripOpsService.listTags.mockResolvedValue({
    tags: [
      { _id: 's1', path: 'COST/TOLL', label: 'Toll', depth: 1, system: true, rev: 0 },
      { _id: 'o1', path: 'COST/GATE_FEE', label: 'Gate fee', depth: 1, system: false, rev: 4 },
    ],
  });
  TripOpsService.updateTag.mockResolvedValue({ tag: {} });
});

it('shows every setup tab on trip access alone, whatever the org flags say', async () => {
  flags.current = {};
  open();
  for (const name of ['Rate cards', 'Document packs', 'Tags']) {
    expect(screen.getByRole('tab', { name })).toBeInTheDocument();
  }
  expect(screen.getByRole('tab', { name: 'Rate cards' })).toHaveAttribute('aria-selected', 'true');
  expect(await screen.findByText('Ultratech')).toBeInTheDocument();
});

it('lists rate cards with a blank lane as any lane and the default bill-on labelled', async () => {
  open();
  expect(await screen.findByText('Ultratech')).toBeInTheDocument();
  expect(screen.getByText('Any lane')).toBeInTheDocument();
  expect(screen.getByText('Loaded quantity (default)')).toBeInTheDocument();
  expect(screen.getByText('₹840 per tonne')).toBeInTheDocument();
});

it('labels default document packs and offers to make them the org’s own', async () => {
  open('/trip-ops/setup?tab=packs');
  expect(await screen.findByText('Default')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Make it yours →' })).toBeInTheDocument();
});

it('hides a system tag without a rev and an own tag with its rev; never offers delete', async () => {
  open('/trip-ops/setup?tab=tags');
  await screen.findByText('Gate fee');
  expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  const hideButtons = screen.getAllByRole('button', { name: 'Hide' });
  fireEvent.click(hideButtons[0]);
  await waitFor(() => expect(TripOpsService.updateTag).toHaveBeenCalledTimes(1));
  const firstCall = TripOpsService.updateTag.mock.calls[0][0];
  fireEvent.click(hideButtons[1]);
  await waitFor(() => expect(TripOpsService.updateTag).toHaveBeenCalledTimes(2));
  const calls = [firstCall, TripOpsService.updateTag.mock.calls[1][0]];
  expect(calls).toEqual(
    expect.arrayContaining([
      { id: 'o1', hidden: true, rev: 4 },
      { id: 's1', hidden: true },
    ]),
  );
});
