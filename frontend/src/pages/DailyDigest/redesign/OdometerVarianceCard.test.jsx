import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import apiMemo from '../../../utils/apiMemo';
import FleetDataService from '../../../services/FleetDataService';
import OdometerVarianceCard from './OdometerVarianceCard';

vi.mock('../../../services/FleetDataService', () => ({
  default: { getFleetOdometerVariance: vi.fn() },
}));
// The tab memory only keeps answers for a signed-in user.
vi.mock('../../../utils/session', async (importOriginal) => ({
  ...(await importOriginal()),
  getToken: () => 'T',
  getUserId: () => 'U1',
  getOrgId: () => 'O1',
  getBranchId: () => null,
}));

const varianceRow = (registrationNumber, unexplainedKm, odometerKm = 1000) => ({
  registrationNumber,
  windows: 4,
  unexplainedWindows: 1,
  windowsWithoutExplanation: 0,
  odometerKm,
  groundKm: odometerKm - unexplainedKm,
  expectedOdoKm: odometerKm - unexplainedKm,
  calibrationGapKm: unexplainedKm,
  siteAllowanceKm: 0,
  gpsGapKm: 0,
  unexplainedKm,
  coveredFrom: '2026-12-04T00:00:00.000Z',
  coveredTo: '2026-12-17T00:00:00.000Z',
});

const answer = (rows, over = {}) => ({
  from: '2026-12-03T18:30:00.000Z',
  to: '2026-12-17T18:30:00.000Z',
  vehiclesInScope: 3,
  vehiclesWithWindows: 3,
  truncated: false,
  rows,
  ...over,
});

function renderCard(props = {}) {
  const ui = (p) => (
    <LanguageContext.Provider
      value={{ lang: 'en', language: languageOf('en'), setLanguage: vi.fn() }}
    >
      <MemoryRouter>
        <OdometerVarianceCard day="2026-12-17" {...p} />
      </MemoryRouter>
    </LanguageContext.Provider>
  );
  const view = render(ui(props));
  return { ...view, rerenderWith: (p) => view.rerender(ui({ ...props, ...p })) };
}

beforeEach(() => {
  apiMemo.clear();
  vi.clearAllMocks();
});

describe('OdometerVarianceCard', () => {
  it('asks once for the whole fleet over the 14 IST days ending with the day', async () => {
    FleetDataService.getFleetOdometerVariance.mockResolvedValue(
      answer([varianceRow('WB11F0362', 197, 1324), varianceRow('WB11F0162', 40)]),
    );
    renderCard();
    expect(await screen.findByText('WB 11 F 0362')).toBeInTheDocument();
    expect(FleetDataService.getFleetOdometerVariance).toHaveBeenCalledTimes(1);
    expect(FleetDataService.getFleetOdometerVariance).toHaveBeenCalledWith(
      { from: '2026-12-03T18:30:00.000Z', to: '2026-12-17T18:30:00.000Z' },
      expect.anything(),
    );
    expect(screen.getByText('+197 km')).toBeInTheDocument();
    expect(
      screen.getByText('197 km more than the road driven, out of 1,324 km on the meter'),
    ).toBeInTheDocument();
  });

  it('keeps only the picked trucks', async () => {
    FleetDataService.getFleetOdometerVariance.mockResolvedValue(
      answer([varianceRow('WB11F0362', 197), varianceRow('WB11F0162', 40)]),
    );
    renderCard({ picked: ['WB11F0162'] });
    expect(await screen.findByText('WB 11 F 0162')).toBeInTheDocument();
    expect(screen.queryByText('WB 11 F 0362')).toBeNull();
  });

  it('opens the detail for a row', async () => {
    FleetDataService.getFleetOdometerVariance.mockResolvedValue(
      answer([varianceRow('WB11F0362', 197)]),
    );
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: /WB 11 F 0362/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('tells "all matched" apart from "nothing was checked"', async () => {
    FleetDataService.getFleetOdometerVariance.mockResolvedValueOnce(answer([]));
    const { unmount } = renderCard();
    expect(
      await screen.findByText('No meter was clearly above the GPS km in these 14 days.'),
    ).toBeTruthy();
    unmount();
    apiMemo.clear();
    FleetDataService.getFleetOdometerVariance.mockResolvedValueOnce(
      answer([], { vehiclesWithWindows: 0 }),
    );
    renderCard();
    expect(
      await screen.findByText('No meter readings were checked in these 14 days.'),
    ).toBeTruthy();
  });

  it('names the trucks whose meter does not move instead of saying all is fine', async () => {
    FleetDataService.getFleetOdometerVariance.mockResolvedValue(
      answer([], { metersNotWorking: ['WB01ZZ0001', 'WB01ZZ0002'] }),
    );
    renderCard({ picked: ['WB01ZZ0001'] });
    expect(
      await screen.findByText(/meter does not move while the truck drives: WB 01 ZZ 0001\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No meter was clearly above/)).toBeNull();
  });

  it('shows a failure with a retry instead of an empty list', async () => {
    FleetDataService.getFleetOdometerVariance
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(answer([varianceRow('WB11F0362', 197)]));
    renderCard();
    expect(await screen.findByText('The meter check could not load.')).toBeInTheDocument();
    expect(
      screen.queryByText('No meter was clearly above the GPS km in these 14 days.'),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('WB 11 F 0362')).toBeInTheDocument();
  });

  it('serves a revisit from memory and asks again on Refresh', async () => {
    FleetDataService.getFleetOdometerVariance.mockResolvedValue(
      answer([varianceRow('WB11F0362', 197)]),
    );
    const first = renderCard();
    await screen.findByText('WB 11 F 0362');
    first.unmount();

    const again = renderCard();
    expect(screen.getByText('WB 11 F 0362')).toBeInTheDocument();
    expect(FleetDataService.getFleetOdometerVariance).toHaveBeenCalledTimes(1);

    again.rerenderWith({ refreshTick: 1 });
    await waitFor(() => expect(FleetDataService.getFleetOdometerVariance).toHaveBeenCalledTimes(2));
  });
});
