import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FleetDataService from '../../services/FleetDataService';
import billPhotoService from '../../services/billPhotoService';
import VehicleHeaderCard from './VehicleHeaderCard';
import ServicePanel from './panels/ServicePanel';
import { DistanceCard, FuelCard, ServiceCard } from './panels/overview/ReferenceOverviewCards';
import FuelPanel from './panels/FuelPanel';
import TelemetryPanel from './panels/TelemetryPanel';
import TyresPanel from './panels/TyresPanel';
import { vehicleAxles } from './vehicleAxles';
import { fluidLevels } from './panels/overview/referenceOverviewModel';

vi.mock('../../services/FleetDataService', () => ({
  default: {
    getVehicleOverview: vi.fn(),
    getVehicleTelemetry: vi.fn(),
    getTyreStatus: vi.fn(),
  },
}));
vi.mock('../../services/billPhotoService', () => ({ default: { uploadBillPhoto: vi.fn() } }));
vi.mock('./panels/ServiceInsights', () => ({ ServiceCentreCard: () => null }));
vi.mock('./VehicleMiniMap', () => ({ default: () => <div>Vehicle map</div> }));
vi.mock('../Compliance/OpenChallanBadge', () => ({ default: () => null }));
const mount = (node) => render(<MemoryRouter>{node}</MemoryRouter>);
beforeEach(() => {
  vi.clearAllMocks();
  FleetDataService.getVehicleOverview.mockResolvedValue({
    fuel: { litres: null, percent: null, at: null },
    def: { litres: null, percent: null, at: null },
  });
  FleetDataService.getTyreStatus.mockResolvedValue({ vehicles: [] });
  billPhotoService.uploadBillPhoto.mockResolvedValue({ id: 'fill-one', reviewStatus: 'AUTO_OK' });
});

describe('recorded axle configuration', () => {
  it('prefers recorded axle count and parses explicit classes without guessing by model', () => {
    expect(vehicleAxles({ axleCount: 3, axleClass: '4 axle' })).toBe(3);
    expect(vehicleAxles({ axleClass: '6x4' })).toBe(3);
    expect(vehicleAxles({ axleClass: '4 axle' })).toBe(4);
    expect(vehicleAxles({ model: '2820' })).toBeNull();
  });
  it('updates the truck drawing when the recorded axle count changes', async () => {
    const { rerender } = mount(
      <VehicleHeaderCard
        reg="WB11T0662"
        profile={{ fleetMaster: { axleCount: 3 } }}
        onGoTab={vi.fn()}
      />,
    );
    const drawing = screen.getByRole('img', { name: /3-axle truck/ });
    expect(drawing.querySelectorAll('g')).toHaveLength(3);
    rerender(
      <MemoryRouter>
        <VehicleHeaderCard
          reg="WB11T0662"
          profile={{ fleetMaster: { axleCount: 4 } }}
          onGoTab={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('img', { name: /4-axle truck/ }).querySelectorAll('g')).toHaveLength(4);
    await waitFor(() => expect(FleetDataService.getVehicleOverview).toHaveBeenCalled());
  });
});

describe('sensor cards', () => {
  it('does not substitute a poll timestamp for a missing sensor timestamp', () => {
    const [fuel, def] = fluidLevels(
      { fuel: { at: null, percent: null }, def: { at: null, percent: null } },
      { primaryFuelLevel: 50, fuelLevelUnit: 'percent', pulledAt: '2026-11-07T10:00:00Z' },
    );
    expect(fuel.at).toBeNull();
    expect(fuel.percent).toBeNull();
    expect(def.at).toBeNull();
  });
  it('does not invent a tank capacity, mileage or range for missing readings', async () => {
    mount(<FuelPanel registrationNumber="WB11T0662" />);
    await screen.findByText('Fuel & DEF levels');
    expect(screen.getAllByText('Capacity not recorded')).toHaveLength(2);
    expect(screen.getByText('No estimate')).toBeInTheDocument();
    expect(screen.queryByText(/3\.8 km/)).not.toBeInTheDocument();
    expect(screen.getByText('Can’t audit yet')).toBeInTheDocument();
  });
  it('shows real zero sensor litres and derives a zero range from measured economy', async () => {
    FleetDataService.getVehicleOverview.mockResolvedValue({
      fuel: {
        litres: 0,
        percent: 0,
        capacityL: 160,
        at: '2026-11-07T10:00:00Z',
        litresBasis: 'SENSOR_LITRES',
      },
      def: { litres: 8.8, percent: null, at: '2026-11-07T10:00:00Z', litresBasis: 'SENSOR_LITRES' },
    });
    mount(<FuelPanel registrationNumber="WB11T0662" kmPerLitre={{ kmPerL: 4 }} />);
    await screen.findByText('Fuel & DEF levels');
    expect(screen.getByText('0 km')).toBeInTheDocument();
    expect(screen.getAllByText('Tank sensor · litres')).toHaveLength(2);
    expect(screen.getByText('160 L tank')).toBeInTheDocument();
  });
});

describe('a GPS box that sends no engine readings', () => {
  const signals = {
    position: 'OK',
    ignition: 'OK',
    odometer: 'NEVER_SENT',
    fuel: 'NEVER_SENT',
    def: 'NEVER_SENT',
    service: 'NEVER_SENT',
  };
  it('keeps the fuel bills and shows no empty tank', async () => {
    mount(
      <FuelPanel
        registrationNumber="WB01ZZ0001"
        signals={signals}
        recentFuelLogs={[{ id: 'one', fuelType: 'Diesel', litres: 100, totalAmount: 9000 }]}
      />,
    );
    expect(await screen.findByText(/No fuel sensor data from this GPS box/)).toBeInTheDocument();
    expect(screen.getByText('Refuels')).toBeInTheDocument();
    expect(screen.queryByText('No reading')).not.toBeInTheDocument();
    expect(screen.queryByText('DEF balance check')).not.toBeInTheDocument();
  });
  it('offers a service record instead of an empty forecast', () => {
    mount(<ServicePanel signals={signals} />);
    expect(screen.getByRole('link', { name: 'Add service record' })).toBeInTheDocument();
    expect(screen.queryByText('Service timeline')).not.toBeInTheDocument();
  });
  it('has no dash and no zero in the dashboard cards', () => {
    const { container } = mount(
      <>
        <ServiceCard signals={signals} onGoTab={vi.fn()} />
        <FuelCard signals={signals} overview={{ fuelBills30: 2 }} onGoTab={vi.fn()} />
        <DistanceCard signals={signals} series={[{ day: '2026-12-01', km: null }]} />
      </>,
    );
    expect(container).toHaveTextContent('this GPS box sends no odometer');
    expect(container).toHaveTextContent('Fuel bills logged · 30 days2');
    expect(container.textContent).not.toMatch(/—|\b0\b/);
  });
  it('says "Not working" for a tank sensor that stands still', () => {
    mount(
      <FuelCard
        signals={{ ...signals, fuel: 'NOT_BELIEVED' }}
        overview={{ fuel: { percent: 40, litres: 160, at: '2026-12-01T10:00:00Z' } }}
        onGoTab={vi.fn()}
      />,
    );
    expect(screen.getByText('Not working')).toBeInTheDocument();
    expect(screen.queryByText(/160 L/)).not.toBeInTheDocument();
  });
});

describe('telemetry availability', () => {
  it('says that the readings did not load, without inventing zeroes', async () => {
    FleetDataService.getVehicleTelemetry.mockRejectedValue({ status: 404 });
    mount(<TelemetryPanel registrationNumber="WB11T0662" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('The readings could not be loaded');
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(FleetDataService.getVehicleTelemetry).toHaveBeenCalledTimes(2));
  });
  it('preserves a reported zero RPM and does not manufacture missing readings', async () => {
    FleetDataService.getVehicleTelemetry.mockResolvedValue({
      channels: [],
      readings: [
        {
          key: 'rpm',
          label: 'Engine speed',
          value: 0,
          unit: 'rpm',
          at: '2026-11-07T10:00:00Z',
          source: 'IALERT_CAN',
        },
        { key: 'gear', label: 'Gear', value: null, unit: '' },
      ],
    });
    mount(<TelemetryPanel registrationNumber="WB11T0662" />);
    await screen.findByText('Engine & electrical · last known readings');
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
    expect(screen.getByText('IALERT CAN')).toBeInTheDocument();
  });
});

it('shows set data without attributing it to every individual wheel', async () => {
  FleetDataService.getTyreStatus.mockResolvedValue({
    vehicles: [
      {
        vehicleId: 'v1',
        registrationNumber: 'WB11T0662',
        tyreCount: 10,
        fittedOdometer: 100,
        currentOdometer: null,
        kmRun: 0,
        remainingKm: 80000,
      },
    ],
  });
  mount(<TyresPanel fleetMaster={{ id: 'v1', registrationNumber: 'WB11T0662', axleCount: 3 }} />);
  await screen.findByText('10 tyres recorded');
  expect(within(screen.getByRole('table')).getAllByText('Not recorded')).toHaveLength(10);
  expect(screen.queryByText('80,000 km')).not.toBeInTheDocument();
});

it('opens the compact photo dialog for this vehicle and refreshes after saving', async () => {
  mount(
    <VehicleHeaderCard
      reg="WB11T0662"
      profile={{ fleetMaster: { _id: 'vehicle-one' } }}
      onGoTab={vi.fn()}
    />,
  );
  await waitFor(() => expect(FleetDataService.getVehicleOverview).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Log fuel' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add bill photo' });
  expect(dialog).toHaveTextContent('WB11T0662');
  expect(within(dialog).queryByLabelText('Litres')).not.toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Bill photo'), {
    target: { files: [new File(['bill'], 'bill.jpg', { type: 'image/jpeg' })] },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Upload' }));
  fireEvent.click(within(dialog).getByRole('combobox', { name: 'Tank full?' }));
  fireEvent.click(screen.getByRole('option', { name: 'No — partial fill' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Upload & save' }));
  await waitFor(() => expect(FleetDataService.getVehicleOverview).toHaveBeenCalledTimes(2));
  expect(billPhotoService.uploadBillPhoto.mock.calls[0][0].body.get('vehicleId')).toBe(
    'vehicle-one',
  );
  fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('shows the same service distance in the header, overview and service tab after live km advances', async () => {
  const prediction = {
    currentOdometer: 10000,
    lastServiceOdometer: 5000,
    projectedServiceDueOdometer: 15000,
    kmUntilDue: 5000,
    risk: 'FINE',
  };
  const health = { canOdo: 12000 };
  mount(
    <>
      <div data-testid="service-header">
        <VehicleHeaderCard reg="WB11T0662" profile={{ prediction, health }} onGoTab={vi.fn()} />
      </div>
      <div data-testid="service-overview">
        <ServiceCard
          prediction={prediction}
          health={health}
          overview={{ odometer: { value: 13000 } }}
          onGoTab={vi.fn()}
        />
      </div>
      <div data-testid="service-tab">
        <ServicePanel prediction={prediction} health={health} />
      </div>
    </>,
  );
  await waitFor(() => expect(FleetDataService.getVehicleOverview).toHaveBeenCalled());
  for (const id of ['service-header', 'service-overview', 'service-tab']) {
    expect(within(screen.getByTestId(id)).getAllByText('5,000 km').length).toBeGreaterThan(0);
    expect(within(screen.getByTestId(id)).queryByText('2,000 km')).not.toBeInTheDocument();
  }
  expect(
    within(screen.getByTestId('service-overview')).getByText('10,000 at forecast'),
  ).toBeInTheDocument();
});
