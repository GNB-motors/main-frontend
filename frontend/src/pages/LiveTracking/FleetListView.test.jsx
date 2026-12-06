import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FleetListView from './FleetListView.jsx';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/PlaceService', () => ({ resolvePlace: vi.fn().mockResolvedValue(null) }));
vi.mock('./wheelseyeFleetService.js', () => ({ addWheelseyeTruckToVehicles: vi.fn() }));
import { addWheelseyeTruckToVehicles } from './wheelseyeFleetService.js';
import { ApiError } from '../../errors/ApiError.js';

/**
 * A failed fleet read must not look like an empty fleet. The rail says what
 * happened and offers the one action that can fix it.
 */
function renderRail(props = {}) {
  return render(
    <MemoryRouter>
      <FleetListView
        isLiveLoading={false}
        vehicles={[]}
        filteredVehicles={[]}
        counts={{ gps: 0 }}
        setIsRailOpen={() => {}}
        triggerMapResize={() => {}}
        selectedId={null}
        setSelectedId={() => {}}
        {...props}
      />
    </MemoryRouter>,
  );
}

describe('FleetListView vehicles-list flag', () => {
  const base = {
    status: 'parked',
    hasFix: true,
    hasGpsFix: true,
    lat: 24.19,
    lng: 82.77,
    speed: null,
  };
  it('tells the owner a WheelsEye truck is not in the Vehicles list', () => {
    const truck = { ...base, id: 'live-UP64T9380', plate: 'UP64T9380', inVehicleList: false };
    renderRail({ vehicles: [truck], filteredVehicles: [truck] });
    expect(screen.getByText(/Not in your Vehicles list/)).toBeTruthy();
  });
  it('adds a WheelsEye truck to Vehicles by its plate, no chassis asked', async () => {
    addWheelseyeTruckToVehicles.mockResolvedValueOnce({ status: 'created' });
    const truck = {
      ...base,
      id: 'live-UP64BT2443',
      plate: 'UP64BT2443',
      provider: 'WHEELSEYE',
      inVehicleList: false,
    };
    renderRail({ vehicles: [truck], filteredVehicles: [truck] });
    expect(screen.queryByText(/chassis number/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add UP64BT2443 to Vehicles' }));
    expect(addWheelseyeTruckToVehicles).toHaveBeenCalledWith(
      'UP64BT2443',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText('Added to Vehicles.')).toBeTruthy();
  });
  it('shows why the add failed', async () => {
    addWheelseyeTruckToVehicles.mockRejectedValueOnce(
      new ApiError('Request failed with status code 409', {
        status: 409,
        body: { message: 'This registration number belongs to another organization' },
      }),
    );
    const truck = {
      ...base,
      id: 'live-UP64BT2443',
      plate: 'UP64BT2443',
      provider: 'WHEELSEYE',
      inVehicleList: false,
    };
    renderRail({ vehicles: [truck], filteredVehicles: [truck] });
    fireEvent.click(screen.getByRole('button', { name: 'Add UP64BT2443 to Vehicles' }));
    expect(
      await screen.findByText('This registration number belongs to another organization'),
    ).toBeTruthy();
  });
  it('says nothing for a truck that is in the list', () => {
    const truck = { ...base, id: 'live-UP64BT2440', plate: 'UP64BT2440', inVehicleList: true };
    renderRail({ vehicles: [truck], filteredVehicles: [truck] });
    expect(screen.queryByText(/Not in your Vehicles list/)).toBeNull();
  });
});

describe('FleetListView error state', () => {
  it('keeps a never-reported truck visible without a location or fabricated measurements', () => {
    const truck = {
      id: 'new',
      plate: 'WB11E5562',
      status: 'offline',
      neverReported: true,
      hasFix: false,
      hasGpsFix: false,
      lat: null,
      lng: null,
      speed: null,
    };
    renderRail({ vehicles: [truck], filteredVehicles: [truck] });
    expect(screen.getByText('WB11E5562')).toBeTruthy();
    expect(screen.getByText('No telemetry received')).toBeTruthy();
    expect(screen.getByText('GPS position unavailable')).toBeTruthy();
    expect(screen.queryByText('0 km/h')).toBeNull();
  });
  it('says the fleet could not be loaded instead of showing zero vehicles', () => {
    renderRail({ error: new Error('network down') });
    expect(screen.getAllByText("Couldn't load your fleet").length).toBeGreaterThan(0);
    expect(screen.queryByText('0 vehicles · 0 live')).toBeNull();
  });

  it('offers a retry that calls back', () => {
    const onRetry = vi.fn();
    renderRail({ error: new Error('network down'), onRetry });

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('still shows the fleet when the error came with vehicles', () => {
    const vehicle = {
      id: 'v1',
      plate: 'WB01AB1234',
      status: 'moving',
      hasFix: true,
    };
    renderRail({
      error: new Error('stream hiccup'),
      vehicles: [vehicle],
      filteredVehicles: [vehicle],
    });
    expect(screen.queryAllByText("Couldn't load your fleet")).toHaveLength(0);
  });
});

it('shows the original vehicle details alongside speed', async () => {
  const vehicle = {
    id: 'v1',
    plate: 'WB01AB1234',
    status: 'moving',
    hasFix: true,
    lat: 22,
    lng: 88,
    speed: 32,
    manufacturer: 'Tata',
    vin: 'TEST-VIN',
  };
  renderRail({ vehicles: [vehicle], filteredVehicles: [vehicle] });
  expect(await screen.findByText('View current location')).toBeInTheDocument();
  expect(screen.getByText('32 km/h')).toBeInTheDocument();
  expect(screen.getByText('Tata')).toBeInTheDocument();
  expect(screen.getByText('VIN: TEST-VIN')).toBeInTheDocument();
});

it('puts trucks with red alert badges first in All without an extra sort control', () => {
  const vehicles = [
    { id: 'moving', plate: 'MOVE1', status: 'moving', ago: 1 },
    { id: 'offline', plate: 'DARK1', status: 'offline', ago: 600 },
  ];
  const { container } = renderRail({
    vehicles,
    filteredVehicles: vehicles,
    alertCounts: new Map([['DARK1', 1]]),
  });
  expect(
    [...container.querySelectorAll('.vc-plate')].map((el) => el.firstChild.textContent),
  ).toEqual(['DARK1', 'MOVE1']);
  expect(
    screen.getByRole('button', { name: 'View 1 unacknowledged alert for DARK1' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Sort trucks' })).not.toBeInTheDocument();
});

it('keeps the usual status order when viewing a filtered fleet', () => {
  const vehicles = [
    { id: 'fresh', plate: 'FRESH1', status: 'moving', ago: 1 },
    { id: 'older', plate: 'OLDER1', status: 'moving', ago: 5 },
  ];
  const { container } = renderRail({
    vehicles,
    filteredVehicles: vehicles,
    filter: 'moving',
    alertCounts: new Map([['OLDER1', 1]]),
  });
  expect(
    [...container.querySelectorAll('.vc-plate')].map((el) => el.firstChild.textContent),
  ).toEqual(['FRESH1', 'OLDER1']);
});

it('opens the badge reason directly without selecting the truck', async () => {
  const vehicle = { id: 'truck', plate: 'WB11F8162', status: 'offline', ago: 180 };
  const setSelectedId = vi.fn();
  renderRail({
    vehicles: [vehicle],
    filteredVehicles: [vehicle],
    setSelectedId,
    alertCounts: new Map([['WB11F8162', 1]]),
    alerts: [
      {
        id: 'alert1',
        vehicleNumber: 'WB11F8162',
        type: 'FLEETEDGE_ALERT_FUEL_DRAIN',
        message: 'Fuel level fell by 35 L while the truck was parked.',
        at: new Date().toISOString(),
        severity: 'WARNING',
      },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: /View 1 unacknowledged alert/ }));
  expect(await screen.findByRole('dialog', { name: 'Alerts for WB11F8162' })).toBeInTheDocument();
  expect(
    screen.getByText('Fuel level fell by 35 L while the truck was parked.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: "Review this truck's alerts" })).toHaveAttribute(
    'href',
    expect.stringContaining('/owner-alerts?'),
  );
  expect(setSelectedId).not.toHaveBeenCalled();
});
