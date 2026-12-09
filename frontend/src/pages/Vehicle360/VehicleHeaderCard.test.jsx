import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FleetDataService from '../../services/FleetDataService';
import VehicleHeaderCard from './VehicleHeaderCard';

vi.mock('../../services/FleetDataService', () => ({
  default: {
    getVehicleOverview: vi.fn(),
    getVehicleTelemetry: vi.fn(),
    getTyreStatus: vi.fn(),
  },
}));
vi.mock('./VehicleMiniMap', () => ({ default: () => <div>Vehicle map</div> }));
vi.mock('./models/VehicleAssemblyViewer', () => ({
  default: ({ definition, fuel, def }) => (
    <p>
      {definition.name} · {fuel.percent}% diesel · {def.percent}% DEF
    </p>
  ),
}));
vi.mock('../Compliance/OpenChallanBadge', () => ({ default: () => null }));
vi.mock('../Mileage/AddBillPhotoDialog', () => ({
  default: ({ onConfirmed }) => (
    <button type="button" onClick={onConfirmed}>
      Confirm fuel log
    </button>
  ),
}));

const shared = { fuel: { litres: 10, percent: 50, at: null }, def: null };

describe('the header card with a shared overview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    FleetDataService.getVehicleOverview.mockResolvedValue({});
  });

  // With a shared overview the card does not read it: the page's own refetch
  // is what refreshes the fuel, DEF and odometer tiles after a fuel log.
  it('refreshes through the page when the overview is shared', async () => {
    const refreshOverview = vi.fn();
    render(
      <MemoryRouter>
        <VehicleHeaderCard
          reg="WB11T0662"
          profile={{ fleetMaster: {} }}
          onGoTab={vi.fn()}
          overview={shared}
          refreshOverview={refreshOverview}
        />
      </MemoryRouter>,
    );
    await waitFor(() => expect(FleetDataService.getVehicleOverview).not.toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'Log fuel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm fuel log' }));

    expect(refreshOverview).toHaveBeenCalled();
  });

  it('refetches its own overview when there is no shared one', async () => {
    render(
      <MemoryRouter>
        <VehicleHeaderCard reg="WB11T0662" profile={{ fleetMaster: {} }} onGoTab={vi.fn()} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(FleetDataService.getVehicleOverview).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'Log fuel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm fuel log' }));

    await waitFor(() => expect(FleetDataService.getVehicleOverview).toHaveBeenCalledTimes(2));
  });

  it('shows the assembly and passes the vehicle readings only for a matching configuration', async () => {
    const fleetMaster = { manufacturer: 'TATA', model: 'Tata Signa 5530.S 6×4' };
    const renderCard = (vehicle) => (
      <MemoryRouter>
        <VehicleHeaderCard
          reg="WB11T0662"
          profile={{ fleetMaster: vehicle }}
          onGoTab={vi.fn()}
          overview={{ ...shared, def: { percent: 21 } }}
        />
      </MemoryRouter>
    );
    const view = render(renderCard(fleetMaster));
    expect(
      await screen.findByText('Tata Signa 5530.S 6×4 · 50% diesel · 21% DEF'),
    ).toBeInTheDocument();
    expect(screen.getByText('Trailer fitment unverified')).toBeInTheDocument();
    view.rerender(renderCard({ ...fleetMaster, model: 'Tata Signa 5530.S 4x2', axleClass: '6x2' }));
    expect(screen.getByRole('img', { name: '3-axle truck, WB11T0662' })).toBeInTheDocument();
  });

  it('offers explicit previews when the axle class is unverified', async () => {
    render(
      <MemoryRouter>
        <VehicleHeaderCard
          reg="WB11T0662"
          profile={{ fleetMaster: { manufacturer: 'TATA', model: '5530.s' } }}
          onGoTab={vi.fn()}
          overview={shared}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('img', { name: /Illustrative truck/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview 4×2' }));
    expect(await screen.findByText(/Tata Signa 5530.S 4×2 · 50% diesel/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview 6×4' }));
    expect(await screen.findByText(/Tata Signa 5530.S 6×4 · 50% diesel/)).toBeInTheDocument();
  });
});
