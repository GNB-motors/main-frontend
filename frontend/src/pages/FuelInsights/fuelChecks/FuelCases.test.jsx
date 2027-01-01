import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import FuelCases from './FuelCases';
import { getFuelChecks, getFuelCase, answerFuelCase } from '@/services/FuelChecksService';

vi.mock('@/services/FuelChecksService', () => ({
  getFuelChecks: vi.fn(),
  getFuelCase: vi.fn(),
  answerFuelCase: vi.fn(),
}));
vi.mock('@/utils/session', async (original) => ({
  ...(await original()),
  getUserRole: () => 'OWNER',
}));

const at = '2026-12-21T06:00:00.000Z';
let answeredId;
let count;
const row = (id) => ({
  id: `case:${id}`,
  source: 'CASE',
  caseId: id,
  result: 'LOSS',
  registrationNumber: `WB01ZZ${id.padStart(4, '0')}`,
  at,
  until: at,
  beforeL: 200,
  afterL: 120,
  litres: 80,
  inr: 7200,
  canAnswer: true,
  answer: null,
  place: 'Test Yard',
  trip: { id: `trip-${id}` },
});

beforeEach(() => {
  vi.clearAllMocks();
  answeredId = null;
  count = 26;
  getFuelChecks.mockImplementation(async ({ page = 1 }) => {
    const ids = Array.from({ length: count }, (_, i) => String(i + 1)).filter(
      (id) => id !== answeredId,
    );
    return {
      coverage: { trucks: count, checked: count, unchecked: [] },
      totals: { likelyLoss: ids.length, litres: ids.length * 80, inr: ids.length * 7200 },
      counts: { LOSS: ids.length, NOT_THEFT: answeredId ? 1 : 0 },
      items: ids.slice((page - 1) * 25, page * 25).map(row),
      total: ids.length,
      page,
      limit: 25,
    };
  });
  getFuelCase.mockImplementation(async (id) => {
    const { place: _place, trip: _trip, inr: _inr, ...check } = row(id);
    return {
      _id: id,
      levels: [],
      check:
        id === answeredId
          ? { ...check, result: 'NOT_THEFT', answer: { value: 'NOT_THEFT', at } }
          : check,
    };
  });
  answerFuelCase.mockImplementation(async (id, answer) => {
    answeredId = id;
    return { caseId: id, answer, at };
  });
});

function mountChecks() {
  render(
    <MemoryRouter initialEntries={['/fuel-checks?result=LOSS']}>
      <FuelCases from="2026-12-21" to="2026-12-21" vehicle="" driver="" />
    </MemoryRouter>,
  );
}

async function openCase(id) {
  fireEvent.click(
    await screen.findByRole('button', {
      name: new RegExp(`Open the fuel check of WB01ZZ${id.padStart(4, '0')}`),
    }),
  );
  return screen.findByRole('dialog');
}

it('returns to the previous valid page when an answer removes the last row on page two', async () => {
  mountChecks();
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  await openCase('26');
  fireEvent.click(screen.getByRole('button', { name: 'Not theft', exact: true }));
  await waitFor(() =>
    expect(getFuelChecks.mock.calls.filter(([q]) => q.page === 1)).toHaveLength(2),
  );
  fireEvent.click(screen.getAllByRole('button', { name: 'Close', exact: true })[0]);
  expect(
    await screen.findByRole('button', { name: /Open the fuel check of WB01ZZ0001/ }),
  ).toBeInTheDocument();
  expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
  expect(screen.queryByText('No drop in this period')).not.toBeInTheDocument();
});

it('replaces the open verdict even after the case disappears from the active loss filter', async () => {
  mountChecks();
  const dialog = await openCase('1');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Not theft', exact: true }));
  expect(
    await within(dialog).findByText('This drop was answered as not theft.'),
  ).toBeInTheDocument();
  expect(within(dialog).queryByText('Likely loss', { exact: true })).not.toBeInTheDocument();
  expect(within(dialog).queryByText(/Ask the driver/)).not.toBeInTheDocument();
  expect(within(dialog).getByText(/Answered: Not theft/)).toBeInTheDocument();
});

it('keeps the list place, price and trip while the case endpoint supplies the verdict', async () => {
  mountChecks();
  const dialog = await openCase('1');
  await waitFor(() => expect(getFuelCase).toHaveBeenCalled());
  expect(within(dialog).getByText(/Test Yard/)).toBeInTheDocument();
  expect(within(dialog).getByText('₹7,200')).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: 'Open the trip' })).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Not theft', exact: true }));
  await within(dialog).findByText('This drop was answered as not theft.');
  expect(within(dialog).getByText(/Test Yard/)).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: 'Open the trip' })).toBeInTheDocument();
});

it('keeps a genuinely empty first page when its only loss is answered', async () => {
  count = 1;
  mountChecks();
  const dialog = await openCase('1');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Not theft', exact: true }));
  await within(dialog).findByText('This drop was answered as not theft.');
  fireEvent.click(screen.getAllByRole('button', { name: 'Close', exact: true })[0]);
  expect(await screen.findByText('No drop in this period')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Previous' })).not.toBeInTheDocument();
});
