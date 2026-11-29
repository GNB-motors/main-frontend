import { beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripCostsPage from './TripCostsPage';
import TripOpsService from '../../../services/TripOpsService';

vi.mock('../../../services/TripOpsService', () => ({
  default: { costSummary: vi.fn(), listCosts: vi.fn(), listTags: vi.fn() },
}));
const { getVehicleList } = vi.hoisted(() => ({ getVehicleList: vi.fn() }));
vi.mock('../../../services/vehicleListService', () => ({ getVehicleList }));

function open() {
  render(
    <MemoryRouter>
      <TripCostsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  getVehicleList.mockResolvedValue([{ _id: 'v1', registrationNumber: 'WB11A1111' }]);
  TripOpsService.listTags.mockResolvedValue({
    tags: [{ _id: 't1', path: 'COST/TOLL', label: 'Toll', depth: 1 }],
  });
  TripOpsService.costSummary.mockImplementation(async ({ groupBy }) =>
    groupBy === 'tag'
      ? { groupBy, rows: [] }
      : {
          groupBy,
          total: { value: 15500, basis: 'ACTUAL' },
          rows: [
            {
              key: 'v1',
              label: 'WB11A1111',
              total: { value: 15500, basis: 'ACTUAL' },
              count: 3,
              perKm: { value: 12.4, basis: 'ESTIMATED' },
            },
          ],
        },
  );
  TripOpsService.listCosts.mockImplementation(async ({ cursor }) =>
    cursor
      ? {
          items: [{ _id: 'c3', title: 'Hamali', amount: 900, expenseDate: '2026-11-03T05:00:00Z' }],
          nextCursor: null,
        }
      : {
          items: [
            {
              _id: 'c1',
              title: 'Toll at Dankuni',
              amount: 1200,
              expenseDate: '2026-11-05T05:00:00Z',
              tags: [{ path: 'COST/TOLL', label: 'Toll' }],
              autoTripKey: 'K1',
              vehicle: { registrationNumber: 'WB11A1111' },
            },
            {
              _id: 'c2',
              title: 'Refund',
              amount: 500,
              isRefund: true,
              expenseDate: '2026-11-04T05:00:00Z',
            },
          ],
          nextCursor: 'next-1',
        },
  );
});

it('shows the period totals, the grouped summary and every cost line', async () => {
  open();
  expect(await screen.findByText('Toll at Dankuni')).toBeInTheDocument();
  const totals = screen.getByRole('region', { name: 'Total spend' });
  expect(within(totals).getByText('₹15,500')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Refunds' })).toHaveTextContent(
    'The cost summary does not report this yet',
  );
  expect(screen.getByText('−₹500')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open trip →' })).toHaveAttribute(
    'href',
    '/auto-trips?search=K1',
  );
  expect(screen.getAllByText('Estimated').length).toBeGreaterThan(0);
});

it('loads the next page below the first', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  expect(await screen.findByText('Hamali')).toBeInTheDocument();
  expect(screen.getByText('Toll at Dankuni')).toBeInTheDocument();
  expect(TripOpsService.listCosts).toHaveBeenLastCalledWith(
    expect.objectContaining({ cursor: 'next-1', limit: 50 }),
    expect.anything(),
  );
});

it('says plainly that cost-head totals wait for tags', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Cost head' }));
  expect(await screen.findByText('No totals by cost head yet')).toBeInTheDocument();
});
