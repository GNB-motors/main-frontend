import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import FleetLinkContext from '../../contexts/fleetLinkContext';
import { indexLinkHealth } from '../../lib/fleetLink';
import FleetDataService from '../../services/FleetDataService';
import { LiveTrackingService } from '../LiveTracking/LiveTrackingService.jsx';
import { VehicleService } from '../Profile/VehicleService.js';
import FleetCoveragePage from './FleetCoveragePage';

vi.mock('../../services/FleetDataService', () => ({
  default: { getFleetCoverage: vi.fn(), getFleetSignal: vi.fn() },
}));
vi.mock('../../utils/session.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getUserRole: () => 'OWNER',
  getProfileField: () => 'org-1',
}));
vi.mock('../../services/manufacturerService', () => ({
  getManufacturerCatalog: vi.fn(async () => [{ value: 'TATA', label: 'Tata Motors' }]),
}));
vi.mock('../Profile/VehicleService.js', () => ({
  VehicleService: { addVehicle: vi.fn(async () => ({})), addBulkVehicles: vi.fn() },
}));
vi.mock('../LiveTracking/LiveTrackingService.jsx', () => ({
  LiveTrackingService: { quickRegisterWheelseye: vi.fn(async () => ({})) },
}));

const providers = (...on) => ({
  fleetEdge: on.includes('fleetEdge'),
  ialert: on.includes('ialert'),
  wheelseye: on.includes('wheelseye'),
});
const summary = {
  inFleetMaster: 3,
  inFleetEdge: 1,
  reportingNow: 1,
  notInFleet: 1,
  inFleetNoGps: 1,
  onGps: 2,
  coveragePct: 50,
};
const coverage = (trucks, extra = {}) => ({ summary: { ...summary, ...extra }, trucks });
const inFleet = {
  registrationNumber: 'WB01ZZ0001',
  vehicleId: 'v1',
  inFleet: true,
  providers: providers('fleetEdge', 'wheelseye'),
  lastSignalAt: '2026-12-26T10:00:00.000Z',
  reporting: false,
};
const noPlate = {
  registrationNumber: null,
  vin: 'TESTVIN0000000002',
  model: 'Test 2518',
  manufacturer: 'TATA',
  inFleet: false,
  providers: providers('fleetEdge'),
};
const wheelseyeOnly = {
  registrationNumber: 'WB01ZZ0003',
  inFleet: false,
  providers: providers('wheelseye'),
};

const renderFrom = (entries, link = null) =>
  render(
    <FleetLinkContext.Provider value={link}>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <Routes>
          <Route path="/fleet-coverage" element={<FleetCoveragePage />} />
          <Route path="/settings" element={<p>Settings page</p>} />
          <Route path="/vehicles/:reg" element={<p>Vehicle 360</p>} />
        </Routes>
      </MemoryRouter>
    </FleetLinkContext.Provider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  FleetDataService.getFleetCoverage.mockResolvedValue(coverage([inFleet, noPlate, wheelseyeOnly]));
  FleetDataService.getFleetSignal.mockResolvedValue({ counts: {}, rows: [] });
});

describe('FleetCoveragePage back button', () => {
  it('returns to the page it was opened from', () => {
    renderFrom(['/vehicles/WB01ZZ0001', '/fleet-coverage']);
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText('Vehicle 360')).toBeInTheDocument();
  });

  it('falls back to Settings when opened directly', () => {
    renderFrom(['/fleet-coverage']);
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText('Settings page')).toBeInTheDocument();
  });
});

describe('FleetCoveragePage — one table for every GPS account', () => {
  it('shows the numbers of the server and one row per truck', async () => {
    renderFrom(['/fleet-coverage']);
    const row = (await screen.findByText('WB01ZZ0001')).closest('tr');
    expect(within(row).getAllByLabelText('Yes')).toHaveLength(2);
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'WheelsEye' })).toBeInTheDocument();
    // No truck of this fleet is on iALERT, so there is nothing to say about it.
    expect(screen.queryByRole('columnheader', { name: 'iALERT' })).toBeNull();
  });

  it('shows the trucks of an org that has WheelsEye only', async () => {
    FleetDataService.getFleetCoverage.mockResolvedValue(
      coverage([wheelseyeOnly], { inFleetEdge: 0 }),
    );
    renderFrom(['/fleet-coverage']);
    expect(await screen.findByText('WB01ZZ0003')).toBeInTheDocument();
    expect(screen.queryByText(/Connect a GPS account/)).toBeNull();
  });

  it('lets the person type the plate the portal does not know, and keeps the VIN', async () => {
    renderFrom(['/fleet-coverage']);
    fireEvent.click(await screen.findByRole('button', { name: 'Enter plate' }));
    const add = screen.getByRole('button', { name: 'Add vehicle' });
    expect(add).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Registration number' }), {
      target: { value: 'wb01 zz 0002' },
    });
    fireEvent.click(add);
    await waitFor(() =>
      expect(VehicleService.addVehicle).toHaveBeenCalledWith('org-1', {
        registrationNumber: 'WB01ZZ0002',
        model: 'Test 2518',
        manufacturer: 'TATA',
        chassisNumber: 'TESTVIN0000000002',
      }),
    );
    await waitFor(() => expect(FleetDataService.getFleetCoverage).toHaveBeenCalledTimes(2));
  });

  it('asks for the make of a WheelsEye truck and adds it through its own endpoint', async () => {
    renderFrom(['/fleet-coverage']);
    fireEvent.click(await screen.findByRole('button', { name: 'Add to fleet' }));
    await screen.findByRole('option', { name: 'Tata Motors' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Make' }), { target: { value: 'TATA' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));
    await waitFor(() =>
      expect(LiveTrackingService.quickRegisterWheelseye).toHaveBeenCalledWith({
        registrationNumber: 'WB01ZZ0003',
        manufacturer: 'TATA',
        model: undefined,
        chassisNumber: undefined,
      }),
    );
  });

  it('filters by what is wrong', async () => {
    renderFrom(['/fleet-coverage']);
    await screen.findByText('WB01ZZ0001');
    fireEvent.click(screen.getByRole('button', { name: /Not in your fleet yet/ }));
    expect(screen.queryByText('WB01ZZ0001')).toBeNull();
    expect(screen.getByText('WB01ZZ0003')).toBeInTheDocument();
  });

  it('offers to reconnect a truck whose login ended', async () => {
    const data = {
      accounts: [],
      otherAccounts: [
        {
          accountId: 'we-1',
          provider: 'WHEELSEYE',
          state: 'NEEDS_RELINK',
          vehicles: [{ registrationNumber: 'WB01ZZ0001', lastDataAt: inFleet.lastSignalAt }],
        },
      ],
    };
    renderFrom(['/fleet-coverage'], { data, index: indexLinkHealth(data) });
    expect(await screen.findByRole('link', { name: 'Reconnect' })).toHaveAttribute(
      'href',
      '/settings/fleetedge-accounts',
    );
  });

  it('keeps the trucks that are not sending on the second tab', async () => {
    renderFrom(['/fleet-coverage']);
    await screen.findByText('WB01ZZ0001');
    fireEvent.click(screen.getByRole('tab', { name: /Trucks not sending/ }));
    expect(await screen.findByText('Every truck is sending')).toBeInTheDocument();
    expect(screen.queryByText('WB01ZZ0001')).toBeNull();
  });

  it('says that loading failed instead of asking to connect an account', async () => {
    FleetDataService.getFleetCoverage.mockRejectedValue(new Error('down'));
    renderFrom(['/fleet-coverage']);
    expect(await screen.findByText('Fleet coverage could not be loaded')).toBeInTheDocument();
  });
});
