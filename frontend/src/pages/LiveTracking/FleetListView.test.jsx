import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FleetListView from './FleetListView.jsx';
import { MemoryRouter } from 'react-router-dom';
import { RefuelAdvisoryService } from '../RefuelAdvisory/RefuelAdvisoryService';

vi.mock('../RefuelAdvisory/RefuelAdvisoryService', () => ({
  RefuelAdvisoryService: { getAdvisories: vi.fn() },
}));

vi.mock('../../services/PlaceService', () => ({ resolvePlace: vi.fn().mockResolvedValue(null) }));

beforeEach(() => {
  vi.clearAllMocks();
  RefuelAdvisoryService.getAdvisories.mockResolvedValue({ advisories: [] });
});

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
    expect(screen.getByRole('button', { name: 'Add to Vehicles' })).toBeVisible();
  });
  it('says nothing for a truck that is in the list', () => {
    const truck = { ...base, id: 'live-UP64BT2440', plate: 'UP64BT2440', inVehicleList: true };
    renderRail({ vehicles: [truck], filteredVehicles: [truck] });
    expect(screen.queryByRole('button', { name: 'Add to Vehicles' })).toBeNull();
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
    expect(screen.getByText('No GPS updates')).toBeTruthy();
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

it('keeps the list focused on the truck, speed and location', async () => {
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
  expect(screen.queryByText(/TEST-VIN/)).not.toBeInTheDocument();
});

it('shows speed, time stopped, today’s distance and engine time of a box without fuel', () => {
  const lastFixAt = Date.now();
  const truck = {
    id: 'gps-only',
    plate: 'WB01ZZ0001',
    status: 'stopped',
    speed: null,
    ignition: 'OFF',
    ago: 0,
    lastFixAt,
    signals: { position: 'OK', fuel: 'NEVER_SENT' },
    cardActivity: {
      speedKmh: 0,
      sinceAt: lastFixAt - 344 * 60000,
      today: { dayStart: new Date(lastFixAt).toISOString(), distanceKm: 22, engineOnMin: 305 },
    },
  };
  renderRail({ vehicles: [truck], filteredVehicles: [truck] });
  expect(screen.getByText('Speed').parentElement).toHaveTextContent('≈ 0 km/h');
  expect(screen.getByText('Stopped for 5 h 44 min · updated just now')).toBeVisible();
  expect(screen.getByText('Today').parentElement).toHaveTextContent('≈ 22 km');
  expect(screen.getByText('Engine on').parentElement).toHaveTextContent('5 h 5 min');
  expect(screen.queryByText('Fuel')).toBeNull();
});

it('explains every place it cannot fill', () => {
  const truck = { id: 'quiet', plate: 'WB01ZZ0002', status: 'offline', live: false, ago: 6000 };
  renderRail({ vehicles: [truck], filteredVehicles: [truck] });
  for (const label of ['Speed', 'Today', 'Fuel']) {
    const place = screen.getByText(label).parentElement;
    expect(place).toHaveTextContent('No data');
    expect(place).toHaveAttribute('title');
  }
  expect(screen.queryByText('—')).toBeNull();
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
    expect.stringContaining('/alert-inbox?'),
  );
  expect(setSelectedId).not.toHaveBeenCalled();
});

it('shows refuel state before clicking and opens the same advice without selecting the truck', async () => {
  const truck = { id: 'truck', plate: 'WB11F8162', status: 'parked', gps: 'Fix' };
  const setSelectedId = vi.fn();
  RefuelAdvisoryService.getAdvisories.mockResolvedValue({
    advisories: [
      { registrationNumber: 'OTHER01', status: 'OK', estimatedRangeKm: 999 },
      { registrationNumber: 'WB11F8162', status: 'REFUEL_SOON', estimatedRangeKm: 120 },
    ],
  });
  renderRail({ vehicles: [truck], filteredVehicles: [truck], setSelectedId });
  expect(screen.queryByText('Fix')).not.toBeInTheDocument();
  const button = await screen.findByRole('button', {
    name: 'Refuel advice for WB11F8162: Refuel soon',
  });
  expect(button).toHaveAttribute('data-refuel-state', 'needed');
  expect(button.textContent).toBe('');
  expect(button).toHaveAttribute('title', 'Refuel soon');
  fireEvent.click(button);
  expect(screen.getByRole('dialog', { name: 'Refuel status' })).toBeInTheDocument();
  expect(screen.getByText('120 km')).toBeInTheDocument();
  expect(screen.queryByText('999 km')).not.toBeInTheDocument();
  expect(setSelectedId).not.toHaveBeenCalled();
  expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledWith(
    { limit: 500 },
    expect.any(AbortSignal),
  );
  expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Close refuel advice' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('shows Normal for healthy fuel and Refuel now for critical fuel before opening a modal', async () => {
  const trucks = [
    { id: 'normal', plate: 'NORMAL01', status: 'parked' },
    { id: 'critical', plate: 'LOW01', status: 'parked' },
    { id: 'unknown', plate: 'UNKNOWN01', status: 'parked' },
  ];
  RefuelAdvisoryService.getAdvisories.mockResolvedValue({
    advisories: [
      { registrationNumber: 'NORMAL01', status: 'OK' },
      { registrationNumber: 'LOW01', status: 'CRITICAL' },
    ],
  });
  renderRail({ vehicles: trucks, filteredVehicles: trucks });
  expect(
    await screen.findByRole('button', { name: 'Refuel advice for NORMAL01: Normal' }),
  ).toHaveAttribute('data-refuel-state', 'normal');
  expect(
    screen.getByRole('button', { name: 'Refuel advice for LOW01: Refuel now' }),
  ).toHaveAttribute('data-refuel-state', 'needed');
  expect(
    screen.getByRole('button', { name: 'Refuel advice for UNKNOWN01: No data' }),
  ).toHaveAttribute('data-refuel-state', 'unknown');
  expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledTimes(1);
});

it('can hide refuel advice when the account does not have access', () => {
  const truck = { id: 'truck', plate: 'WB11F8162', status: 'parked', gps: 'Fix' };
  renderRail({ vehicles: [truck], filteredVehicles: [truck], canViewRefuel: false });
  expect(screen.queryByRole('button', { name: /Refuel advice/ })).not.toBeInTheDocument();
  expect(RefuelAdvisoryService.getAdvisories).not.toHaveBeenCalled();
});
