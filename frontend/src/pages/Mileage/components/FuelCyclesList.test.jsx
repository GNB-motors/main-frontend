import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../mileageApi', () => ({
  MileageApi: { fuelCycles: vi.fn() },
}));

import { MileageApi } from '../mileageApi';
import FuelCyclesList from './FuelCyclesList';

const range = { from: '2026-10-01', to: '2026-11-01' };

const cycle = (extra = {}) => ({
  _id: 'c1',
  fullBasis: 'SLIP',
  slipFuelL: 400,
  registrationNumber: 'WB11J8562',
  open: { source: 'BILL', at: '2026-10-01T04:00:00Z', odo: 100000 },
  close: { source: 'BILL', at: '2026-10-04T04:00:00Z', odo: 101200 },
  km: { odo: 1200 },
  fuel: { bills: 400, ecu: 380, tankDelta: 0 },
  mileage: { tankToTank: 3, ecu: 3.16 },
  coverage: { kmMeasured: 0.92, fuelEcu: 0.5 },
  flags: [],
  status: 'RECONCILED',
  ...extra,
});

const renderList = () =>
  render(
    <MemoryRouter>
      <FuelCyclesList range={range} />
    </MemoryRouter>,
  );

describe('Mileage → the register fuel cycles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    MileageApi.fuelCycles.mockResolvedValue({ data: { rows: [cycle()] } });
  });

  it('says where the km/L came from', async () => {
    MileageApi.fuelCycles.mockResolvedValue({
      data: { rows: [cycle({ fullBasis: 'REGISTER_MAIN' })] },
    });
    renderList();

    expect(await screen.findByText('3.00 km/L')).toBeInTheDocument();
    expect(screen.getByText('from register rows')).toBeInTheDocument();
  });

  it('excludes rows whose full-tank basis is unknown', async () => {
    MileageApi.fuelCycles.mockResolvedValue({ data: { rows: [cycle({ fullBasis: null })] } });
    renderList();
    expect(await screen.findByText('No full-tank rounds in these dates')).toBeInTheDocument();
    expect(screen.queryByText('WB11J8562')).not.toBeInTheDocument();
  });

  it('excludes records flagged with an unknown fill type', async () => {
    MileageApi.fuelCycles.mockResolvedValue({
      data: { rows: [cycle({ flags: ['FILL_TYPE_UNKNOWN'] })] },
    });
    renderList();
    expect(await screen.findByText('No full-tank rounds in these dates')).toBeInTheDocument();
  });

  it('shows the round diesel without counting the opening fill again', async () => {
    MileageApi.fuelCycles.mockResolvedValue({
      data: { rows: [cycle({ fuel: { bills: 700, ecu: 380 } })] },
    });
    renderList();
    const row = (await screen.findByText('WB11J8562')).closest('tr');
    expect(within(row).getByText('400 L')).toBeInTheDocument();
    expect(within(row).queryByText('700 L')).not.toBeInTheDocument();
  });

  it('keeps a missing register-round diesel total blank and labels the full-tank assumption', async () => {
    MileageApi.fuelCycles.mockResolvedValue({
      data: { rows: [cycle({ fullBasis: 'REGISTER_MAIN', slipFuelL: null })] },
    });
    renderList();
    const row = (await screen.findByText('WB11J8562')).closest('tr');
    expect(within(row).getByText('—')).toBeInTheDocument();
    expect(screen.getByText(/Register MAIN rows are treated as full tanks/)).toBeInTheDocument();
  });

  it('says what was not measured, in plain words', async () => {
    MileageApi.fuelCycles.mockResolvedValue({
      data: { rows: [cycle({ flags: ['GAP_NOT_ASSESSED', 'LEDGER_PARTIAL'] })] },
    });
    renderList();

    expect(
      await screen.findByText('not assessed yet · ledger covers part of this cycle'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/GAP_NOT_ASSESSED/)).not.toBeInTheDocument();
  });
});
