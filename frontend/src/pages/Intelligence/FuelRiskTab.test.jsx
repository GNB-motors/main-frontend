import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import FuelRiskTab from './FuelRiskTab.jsx';
import {
  answerFuelCase,
  getFuelCase,
  getFuelChecks,
  getWatchPlaces,
} from '../../services/FuelChecksService.js';
import { getUserRole } from '../../utils/session.js';

vi.mock('../../services/FuelChecksService.js', () => ({
  getFuelChecks: vi.fn(),
  getWatchPlaces: vi.fn(),
  getFuelCase: vi.fn(),
  answerFuelCase: vi.fn(),
}));
vi.mock('../../utils/session.js', async (original) => ({
  ...(await original()),
  getUserRole: vi.fn(),
}));

const loss = {
  id: 'case:c1',
  source: 'CASE',
  caseId: 'c1',
  result: 'LOSS',
  registrationNumber: 'WB01ZZ0001',
  at: '2026-12-21T20:40:00.000Z',
  place: 'Test Yard',
  beforeL: 212,
  afterL: 126,
  litres: 86,
  inr: 7800,
  canAnswer: true,
  answer: null,
  trip: { id: 't1' },
};
const shortDay = {
  id: 'day:d1',
  source: 'DAY',
  caseId: null,
  result: 'DAY_SHORT',
  registrationNumber: 'WB01ZZ0002',
  at: '2026-12-20T18:30:00.000Z',
  litres: 240,
  inr: 21800,
  day: { openL: 300, closeL: 0, billedL: null, burnedL: 60, missingL: 240, zeroReading: true },
};
const answerOf = (extra = {}) => ({
  coverage: {
    trucks: 14,
    checked: 2,
    unchecked: [
      { reason: 'NEVER_SENT', count: 12, trucks: [{ registrationNumber: 'WB01ZZ0009' }] },
    ],
  },
  totals: { likelyLoss: 1, litres: 86, inr: 7800, gaugeTrucks: 0, toAnswer: 1 },
  counts: { LOSS: 1, DAY_SHORT: 1, CAME_BACK: 3 },
  items: [loss, shortDay],
  total: 2,
  page: 1,
  limit: 25,
  ...extra,
});

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{`${pathname}${search}`}</output>;
}
const show = (url = '/fuel-checks') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Address />
      <Routes>
        <Route path="/fuel-checks" element={<FuelRiskTab from="2026-12-20" to="2026-12-26" />} />
        <Route path="/fuel-checks/hotspot/:id" element={<p>One place</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('Fuel checks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserRole.mockReturnValue('OWNER');
    getFuelChecks.mockResolvedValue(answerOf());
    getWatchPlaces.mockResolvedValue({ learnedOverDays: 90, items: [] });
    getFuelCase.mockResolvedValue({
      _id: 'c1',
      check: loss,
      levels: [
        { at: '2026-12-21T20:00:00.000Z', levelL: 212, engineOn: false },
        { at: '2026-12-21T21:00:00.000Z', levelL: 126, engineOn: false },
      ],
    });
    answerFuelCase.mockResolvedValue({ answer: 'NOT_THEFT', at: '2026-12-26T06:00:00.000Z' });
  });

  it('shows the drops, the trucks that were checked, and no network or map numbers', async () => {
    show();
    expect(await screen.findByText('Test Yard')).toBeInTheDocument();
    expect(screen.getByText(/Checked: 2 of 14 trucks\. 12 send no fuel level\./)).toBeVisible();
    expect(screen.getByText('86 L, ₹7,800')).toBeInTheDocument();
    expect(screen.queryByText(/network|hotspot|drain/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See trucks' }));
    expect(screen.getByRole('link', { name: 'WB01ZZ0009' })).toBeInTheDocument();
  });

  it('a fleet without a fuel level reads "Cannot be checked", not 0', async () => {
    getFuelChecks.mockResolvedValue(
      answerOf({
        coverage: { trucks: 12, checked: 0, unchecked: [{ reason: 'NEVER_SENT', count: 12 }] },
        totals: { likelyLoss: null, litres: null, inr: null, gaugeTrucks: null, toAnswer: null },
        counts: {},
        items: [],
        total: 0,
      }),
    );
    show();
    expect(await screen.findByText('Cannot be checked')).toBeInTheDocument();
    expect(screen.getByText('No truck could be checked')).toBeInTheDocument();
    expect(screen.queryByText(/₹0|^0 L/)).not.toBeInTheDocument();
  });

  it('a link of the Digest shows the days that do not add up', async () => {
    show('/fuel-checks?result=DAY_SHORT');
    await screen.findByText('Test Yard');
    expect(getFuelChecks).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-12-20', to: '2026-12-26', result: 'DAY_SHORT' }),
    );
    expect(screen.getByRole('button', { name: /^Day does not add up/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('keeps the trucks picked in the Digest until the owner asks for all', async () => {
    show('/fuel-checks?result=DAY_SHORT&trucks=WB01ZZ0002');
    fireEvent.click(await screen.findByRole('button', { name: 'Show all trucks' }));
    await waitFor(() => expect(getFuelChecks).toHaveBeenCalledTimes(2));
    expect(getFuelChecks.mock.calls.map(([query]) => query.trucks)).toEqual(['WB01ZZ0002', '']);
  });

  it('opens a case from a link and takes the answer of the owner', async () => {
    show('/fuel-checks?case=c1');
    const drawer = await screen.findByRole('dialog');
    expect(await within(drawer).findByText('Likely loss')).toBeInTheDocument();
    fireEvent.click(await within(drawer).findByRole('button', { name: 'Not theft' }));
    expect(await within(drawer).findByText(/Answered: Not theft/)).toBeInTheDocument();
    expect(answerFuelCase).toHaveBeenCalledWith('c1', 'NOT_THEFT', expect.anything());
    // The list and its totals change with the answer.
    await waitFor(() => expect(getFuelChecks).toHaveBeenCalledTimes(2));
  });

  it('a manager reads the case but does not answer it', async () => {
    getUserRole.mockReturnValue('MANAGER');
    show('/fuel-checks?case=c1');
    const drawer = await screen.findByRole('dialog');
    expect(await within(drawer).findByText('The owner has not answered yet.')).toBeInTheDocument();
    expect(within(drawer).queryByRole('button', { name: 'Theft' })).not.toBeInTheDocument();
  });

  it('a day opens as a sum, with the doubt about a gauge that read 0', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: /fuel check of WB01ZZ0002/ }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('Filled, from the bills').nextSibling).toHaveTextContent(
      'Not known',
    );
    expect(within(drawer).getByText(/The gauge read 0 L/)).toBeInTheDocument();
    expect(getFuelCase).not.toHaveBeenCalled();
  });

  it('lists the places to watch in the second tab and opens one', async () => {
    getWatchPlaces.mockResolvedValue({
      learnedOverDays: 90,
      items: [
        {
          id: 'h1',
          name: 'Test Lay-by',
          source: 'AUTO_LEARNED',
          drops: 0,
          litres: null,
          trucks: [],
          learnedCount: 3,
          learnedLastAt: '2026-12-01T06:00:00.000Z',
        },
      ],
    });
    show();
    fireEvent.click(await screen.findByRole('tab', { name: 'Places to watch' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Test Lay-by' }));
    expect(await screen.findByText('One place')).toBeInTheDocument();
  });

  it('sends an old place link to the page of that place', async () => {
    show('/fuel-checks?hotspot=h1');
    expect(await screen.findByText('One place')).toBeInTheDocument();
    expect(screen.getByTestId('address')).toHaveTextContent('/fuel-checks/hotspot/h1');
  });

  it('says when the list could not be loaded', async () => {
    getFuelChecks.mockRejectedValue(new Error('Request failed'));
    show();
    expect(await screen.findByText(/Couldn't load this/)).toBeInTheDocument();
  });
});
