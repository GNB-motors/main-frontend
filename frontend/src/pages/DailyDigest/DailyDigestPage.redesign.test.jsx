/**
 * The Daily report page (redesign): what it asks the server for and when.
 * Replaces DigestStory.test.jsx, whose checks were about the previous layout's
 * headings, skeletons and info tips; the request behaviour it pinned is kept here.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const {
  getDigest,
  getDailyFuel,
  getMorningBrief,
  getOwnerReport,
  getVehicleList,
  listTrips,
  refreshLive,
  ownerDigest,
  refuellingDay,
} = vi.hoisted(() => ({
  getDigest: vi.fn(),
  getDailyFuel: vi.fn(),
  getMorningBrief: vi.fn(),
  getOwnerReport: vi.fn(),
  getVehicleList: vi.fn(),
  listTrips: vi.fn(),
  refreshLive: vi.fn(),
  ownerDigest: vi.fn(),
  refuellingDay: vi.fn(),
}));

vi.mock('../../services/fleetViewService', () => ({
  fleetViewService: {
    getDigest,
    // The page asks conditionally; a server without a tag answers plainly.
    getDigestConditional: vi.fn(async ({ date, quick, signal }) => ({
      status: 200,
      data: await getDigest({ date, quick, signal }),
      etag: null,
    })),
    getDailyFuel,
    getMorningBrief,
    getOwnerReport,
  },
}));
vi.mock('../../services/OwnerValueService', () => ({
  default: { getDigest: ownerDigest, getRefuellingDay: refuellingDay },
}));
vi.mock('../../hooks/useLivePositions', () => ({
  useLivePositions: () => ({ positions: [], isLoading: false, refresh: refreshLive }),
}));
vi.mock('../../services/vehicleListService', () => ({
  getVehicleList,
  invalidateVehicleList: vi.fn(),
}));
vi.mock('../../services/AutoTripService', () => ({ AutoTripService: { list: listTrips } }));
vi.mock('../../services/FleetDataService', () => ({
  default: {
    getFleetOdometerVariance: vi.fn().mockResolvedValue({
      from: '2026-11-19T18:30:00.000Z',
      to: '2026-11-02T18:30:00.000Z',
      vehiclesInScope: 0,
      vehiclesWithWindows: 0,
      truncated: false,
      rows: [],
    }),
  },
}));

import DailyDigestPage from './DailyDigestPage';
import apiMemo from '../../utils/apiMemo';
import digestFixture from '../../test/fixtures/redesign/digest.json';

const renderPage = (url = '/digest') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <DailyDigestPage />
    </MemoryRouter>,
  );

const HEADLINE = /A good day: 41 loaded trips, 3 trucks need you\./;

describe('DailyDigestPage (redesign)', () => {
  beforeEach(() => {
    apiMemo.clear();
    getDigest.mockReset().mockResolvedValue(digestFixture);
    getOwnerReport.mockReset().mockResolvedValue({ sections: [] });
    getMorningBrief.mockReset().mockResolvedValue({});
    getDailyFuel.mockReset().mockResolvedValue({ items: [] });
    getVehicleList.mockReset().mockResolvedValue([{ registrationNumber: 'WB11F0162' }]);
    listTrips.mockReset().mockResolvedValue({ items: [], total: 7 });
    refreshLive.mockReset();
    ownerDigest.mockReset().mockResolvedValue({});
    refuellingDay.mockReset().mockResolvedValue(null);
  });

  it('asks for the digest in two parts, quick then full, and shows the full headline', async () => {
    let finishFull;
    getDigest.mockImplementation(({ quick }) =>
      quick
        ? Promise.resolve({ ...digestFixture, pending: ['runs'], headline: 'Not enough is known.' })
        : new Promise((resolve) => {
            finishFull = resolve;
          }),
    );
    renderPage();
    await waitFor(() => expect(getDigest).toHaveBeenCalledTimes(2));
    expect(getDigest.mock.calls.map(([a]) => Boolean(a.quick)).sort()).toEqual([false, true]);
    finishFull(digestFixture);
    expect(await screen.findByText(HEADLINE)).toBeInTheDocument();
  });

  it('keeps the extra fuel cost unknown when the morning brief has no calculation', async () => {
    renderPage();
    await screen.findByText(HEADLINE);
    const tile = screen.getByText(/^Extra fuel cost/, { selector: '.dr-kpi-label' }).closest('a');
    expect(tile).toHaveTextContent('—');
    expect(tile).toHaveTextContent('Not counted yet');
  });

  it('never asks for the trips list or the fleet inventory', async () => {
    renderPage();
    await screen.findByText(HEADLINE);
    expect(listTrips).not.toHaveBeenCalled();
    expect(getVehicleList).not.toHaveBeenCalled();
    expect(getDailyFuel).toHaveBeenCalledTimes(1);
  });

  it('says it could not load the report when the request failed', async () => {
    getDigest.mockRejectedValue(new Error('boom'));
    renderPage();
    expect(await screen.findByText("We could not load this day's report.")).toBeInTheDocument();
  });

  it('refreshes each source once, asking the server to rebuild', async () => {
    renderPage();
    await screen.findByText(HEADLINE);
    await waitFor(() => expect(screen.getByRole('button', { name: /Refresh/ })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    await waitFor(() => expect(getDigest).toHaveBeenCalledTimes(4));
    for (const [args] of getDigest.mock.calls.slice(2)) expect(args.fresh).toBe(true);
    expect(getDailyFuel).toHaveBeenCalledTimes(2);
    expect(getDailyFuel.mock.calls[1][0].fresh).toBe(true);
    expect(getOwnerReport.mock.calls.at(-1)[0].fresh).toBe(true);
    expect(getMorningBrief.mock.calls.at(-1)[0].fresh).toBe(true);
    expect(refreshLive).toHaveBeenCalledTimes(1);
  });

  it('changes the day without reloading trips or the fleet inventory', async () => {
    renderPage('/digest?date=2026-11-02');
    await screen.findByText(HEADLINE);
    fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));
    await waitFor(() =>
      expect(getOwnerReport).toHaveBeenLastCalledWith(
        expect.objectContaining({ day: '2026-11-01' }),
      ),
    );
    await waitFor(() =>
      expect(getDailyFuel).toHaveBeenLastCalledWith(expect.objectContaining({ day: '2026-11-01' })),
    );
    expect(listTrips).not.toHaveBeenCalled();
    expect(getVehicleList).not.toHaveBeenCalled();
  });

  it('asks every per-truck read for the trucks picked in the URL', async () => {
    renderPage('/digest?date=2026-11-02&trucks=wb11k9162,WB11J7362');
    await screen.findByText(HEADLINE);
    const picked = ['WB11J7362', 'WB11K9162'];
    await waitFor(() =>
      expect(getOwnerReport).toHaveBeenLastCalledWith(expect.objectContaining({ trucks: picked })),
    );
    expect(getMorningBrief).toHaveBeenLastCalledWith(expect.objectContaining({ trucks: picked }));
    expect(getDailyFuel).toHaveBeenLastCalledWith(expect.objectContaining({ trucks: picked }));
    await waitFor(() =>
      expect(ownerDigest).toHaveBeenLastCalledWith(
        expect.objectContaining({ trucks: 'WB11J7362,WB11K9162' }),
        expect.anything(),
      ),
    );
    await waitFor(() =>
      expect(refuellingDay).toHaveBeenLastCalledWith(
        { day: '2026-11-02', trucks: picked },
        expect.anything(),
      ),
    );
    expect(screen.getByText('Showing 2 of 2 trucks:')).toBeInTheDocument();
  });
});
