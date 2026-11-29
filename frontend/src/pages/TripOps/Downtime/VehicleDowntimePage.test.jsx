import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripOpsService from '../../../services/TripOpsService';
import VehicleDowntimePage from './VehicleDowntimePage';

vi.mock('../../../services/TripOpsService', () => ({
  default: {
    openDowntime: vi.fn(),
    downtimeEpisode: vi.fn(),
    downtimeHistory: vi.fn(),
    downtimeStats: vi.fn(),
    listTags: vi.fn(),
    setDowntimeStage: vi.fn(),
    openEpisode: vi.fn(),
  },
}));
vi.mock('../../../services/vehicleListService', () => ({
  getVehicleList: vi.fn().mockResolvedValue([{ _id: 'v1', registrationNumber: 'WB11A1111' }]),
}));

const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();

const episodes = [
  {
    _id: 'e-short',
    rev: 0,
    registrationNumber: 'WB11A1111',
    startedAt: hoursAgo(3),
    currentStage: 'AT_WORKSHOP',
    loss: { perDay: { value: null, basis: 'UNKNOWN', reason: 'No loaded trips in 90 days' } },
  },
  {
    _id: 'e-long',
    rev: 2,
    registrationNumber: 'WB22B2222',
    startedAt: hoursAgo(50),
    currentStage: 'WAITING',
    waitingFor: { path: 'DOWNTIME_WAIT/PARTS', label: 'Parts' },
    cause: { components: [{ path: 'COMPONENT/CLUTCH', label: 'Clutch' }] },
    overdue: { is: true, reason: 'Past the promised ready time' },
    loss: { perDay: { value: 2400, basis: 'PEER_ESTIMATE', n: 4 } },
  },
];

const renderPage = (path = '/trip-ops/downtime') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <VehicleDowntimePage />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  TripOpsService.openDowntime.mockResolvedValue({
    items: episodes,
    asOf: new Date().toISOString(),
  });
  TripOpsService.listTags.mockResolvedValue({ tags: [] });
  TripOpsService.downtimeEpisode.mockImplementation((id) =>
    Promise.resolve({ episode: episodes.find((e) => e._id === id) }),
  );
});

describe('VehicleDowntimePage', () => {
  it('lists open episodes longest down first, with the stat cards', async () => {
    renderPage();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('WB22B2222');
    expect(rows[0]).toHaveTextContent('Clutch');
    expect(rows[0]).toHaveTextContent('For parts');
    expect(rows[0]).toHaveTextContent('Overdue');
    expect(rows[1]).toHaveTextContent('WB11A1111');
    expect(rows[1]).toHaveTextContent('Cause not given');
    expect(screen.getByText('2 down')).toBeInTheDocument();
  });

  it('never shows a made-up loss: unknown stays — and an estimate is marked', async () => {
    renderPage();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    // ₹2,400 a day (₹100/h) × ~50 h, a peer estimate.
    expect(within(rows[0]).getByText(/^₹5,0\d\d$/)).toHaveClass('dtx-estimated');
    expect(within(rows[1]).getByText('—')).toHaveClass('dtx-unknown');
  });

  it('opens the episode drawer from a row and reads the episode', async () => {
    renderPage();
    const table = await screen.findByRole('table');
    fireEvent.click(within(table).getAllByRole('row')[1]);
    await waitFor(() => expect(TripOpsService.downtimeEpisode).toHaveBeenCalled());
    expect(TripOpsService.downtimeEpisode.mock.calls[0][0]).toBe('e-long');
    expect(await screen.findByText('Downtime episode')).toBeInTheDocument();
  });

  it('opens the drawer named in ?episode=', async () => {
    renderPage('/trip-ops/downtime?episode=e-short');
    await waitFor(() => expect(TripOpsService.downtimeEpisode).toHaveBeenCalled());
    expect(TripOpsService.downtimeEpisode.mock.calls[0][0]).toBe('e-short');
  });

  it('keeps the figures unknown, not 0, when the board fails', async () => {
    TripOpsService.openDowntime.mockRejectedValue({ status: 500, message: 'boom' });
    renderPage();
    expect(await screen.findByText('Could not load this section')).toBeInTheDocument();
    expect(screen.getAllByText('The board did not load').length).toBeGreaterThan(0);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
