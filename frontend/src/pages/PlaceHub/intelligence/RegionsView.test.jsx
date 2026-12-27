import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastContainer } from 'react-toastify';
import RegionsView from './RegionsView.jsx';
import PlaceIntelligenceService from './PlaceIntelligenceService';

vi.mock('./RegionMap.jsx', () => ({ default: () => <div>Region map</div> }));
vi.mock('./PlaceIntelligenceService', () => ({
  default: { listRegions: vi.fn(), decideRegion: vi.fn() },
}));

const region = {
  _id: 'r1',
  status: 'PROPOSED',
  name: null,
  memberCount: 2,
  diameterM: 889,
  coVisitScore: 0.05,
  evidence: 'SPATIAL',
  visits: 31,
  members: [
    {
      _id: 'm1',
      name: null,
      locality: { label: 'Unmarked, near Test Nagar (400 m)' },
      siteType: 'UNKNOWN',
      lat: 23,
      lng: 87,
      radiusM: 90,
      visits: 21,
    },
    { _id: 'm2', name: 'Test gate', siteType: 'UNKNOWN', lat: 23.004, lng: 87, visits: 10 },
  ],
};

const answer = (items, total = items.length) => ({ items, total, page: 1, limit: 25 });

function renderView(props = {}) {
  return render(
    <>
      <RegionsView {...props} />
      <ToastContainer />
    </>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  PlaceIntelligenceService.listRegions.mockResolvedValue(answer([region]));
  PlaceIntelligenceService.decideRegion.mockResolvedValue({});
});

describe('joined places', () => {
  it('shows a row an owner can understand, without a raw score', async () => {
    renderView();
    const row = (await screen.findByText('Near Test Nagar (400 m)')).closest('tr');
    expect(row).toHaveTextContent('2 stop points within 889 m');
    expect(row).toHaveTextContent('31');
    expect(row).toHaveTextContent('No truck was seen moving between them.');
    expect(row).not.toHaveTextContent('0.05');
    expect(row.querySelectorAll('.pi-region-sketch circle')).toHaveLength(2);
  });

  it('is answered from the map, and the answer can be taken back', async () => {
    const onChanged = vi.fn();
    renderView({ onChanged });
    fireEvent.click(await screen.findByRole('button', { name: 'Review Near Test Nagar (400 m)' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Region map')).toBeInTheDocument();
    expect(within(dialog).getByText('Test gate')).toBeInTheDocument();
    expect(within(dialog).getByText('Are these one place?')).toBeInTheDocument();
    expect(within(dialog).getByText(/will not count as a trip/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, one place' }));
    await waitFor(() =>
      expect(PlaceIntelligenceService.decideRegion.mock.calls[0][0]).toEqual({
        id: 'r1',
        decision: 'CONFIRM',
      }),
    );
    expect(onChanged).toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(PlaceIntelligenceService.decideRegion.mock.calls[1][0]).toEqual({
        id: 'r1',
        decision: 'REOPEN',
      }),
    );
  });

  it('lets an earlier answer be taken back from its tab', async () => {
    PlaceIntelligenceService.listRegions.mockResolvedValue(
      answer([{ ...region, status: 'REJECTED', decidedBy: 'MANAGER' }]),
    );
    renderView();
    fireEvent.click(screen.getByRole('tab', { name: 'Kept separate' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Open Near Test Nagar/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByText('Are these one place?')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo this answer' }));
    await waitFor(() =>
      expect(PlaceIntelligenceService.decideRegion.mock.calls[0][0].decision).toBe('REOPEN'),
    );
  });

  it('works with an older backend that sends no members or reason', async () => {
    const old = { ...region, members: undefined, evidence: undefined, visits: undefined };
    PlaceIntelligenceService.listRegions.mockResolvedValue(answer([old]));
    renderView();
    const row = (await screen.findByText('2 stop points without a name')).closest('tr');
    expect(row).toHaveTextContent('—');
  });

  it('pages through more groups than fit on one page', async () => {
    PlaceIntelligenceService.listRegions.mockResolvedValue(answer([region], 60));
    renderView();
    await screen.findByText('Near Test Nagar (400 m)');
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() =>
      expect(PlaceIntelligenceService.listRegions.mock.lastCall[0]).toMatchObject({
        status: 'PROPOSED',
        page: 2,
        limit: 25,
      }),
    );
  });
});
