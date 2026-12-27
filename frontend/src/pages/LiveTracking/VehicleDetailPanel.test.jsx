import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VehicleDetailPanel from './VehicleDetailPanel';
import FleetLinkContext from '../../contexts/fleetLinkContext';
import { indexLinkHealth } from '../../lib/fleetLink';

const { getWhereNext } = vi.hoisted(() => ({
  getWhereNext: vi.fn(),
}));

vi.mock('../../services/FleetDataService.js', () => ({
  default: { getVehicleHealth: async () => ({}), getLatestVehicleStatus: async () => [] },
}));

vi.mock('../../services/fleetViewService', () => ({
  fleetViewService: { getWhereNext },
}));

const releaseVehicle = {
  id: 'live-WB01AB1234',
  plate: 'WB 01 AB 1234',
  status: 'moving',
  ago: 2,
  manufacturer: 'Tata',
  model: 'Signa 5530',
  vin: 'MAT123456789',
  hasFix: true,
  hasGpsFix: true,
  ignition: 'ON',
  odo: 123456,
  fuel: 32,
  defLevel: 80,
  lat: 22.67,
  lng: 88.3,
};

function renderPanel(vehicle = releaseVehicle, extra = {}) {
  return render(
    <MemoryRouter>
      <VehicleDetailPanel
        selectedVehicle={vehicle}
        setSelectedId={() => {}}
        exitReplay={() => {}}
        isTrailVisible={false}
        shareCreating={false}
        handleShareVehicle={() => {}}
        selectedDriver={null}
        {...extra}
      />
    </MemoryRouter>,
  );
}

describe('VehicleDetailPanel', () => {
  it('uses the vehicle header for Fleet without an extra navigation row', () => {
    const onBackToFleet = vi.fn();
    const { container } = renderPanel(releaseVehicle, { onBackToFleet });
    expect(container.querySelector('.dtop')).toBeNull();
    const button = screen.getByRole('button', { name: 'Back to fleet' });
    expect(button.closest('header')).toContainElement(screen.getByText(releaseVehicle.plate));
    fireEvent.click(button);
    expect(onBackToFleet).toHaveBeenCalledTimes(1);
  });
  beforeEach(() => {
    getWhereNext.mockReset();
    // There is no `/now` endpoint to wait for any more: the panel reads the
    // live position row.
    getWhereNext.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }));
  });

  it('opens the truck’s alerts in a modal from the icon beside Track', () => {
    renderPanel(releaseVehicle, {
      vehicleAlerts: [
        {
          id: 'a1',
          type: 'FLEETEDGE_ALERT_FUEL_DRAIN',
          message: 'Fuel fell by 35 L while parked.',
          at: '2026-11-28T04:00:00Z',
        },
      ],
    });
    expect(screen.queryByText('Fuel fell by 35 L while parked.')).not.toBeInTheDocument();
    expect(screen.queryByText('Alerts')).not.toBeInTheDocument();
    expect(screen.queryByText(/Alerts to review/)).not.toBeInTheDocument();
    expect(screen.queryByText('Unacknowledged · last 24 hours')).not.toBeInTheDocument();
    const alertButton = screen.getByRole('button', { name: /View 1 unacknowledged alert/ });
    expect(alertButton).toHaveTextContent('Alert');
    expect(alertButton.parentElement).toBe(
      screen.getByRole('link', { name: 'Track' }).parentElement,
    );
    fireEvent.click(alertButton);
    expect(screen.getByRole('dialog', { name: 'Alerts for WB 01 AB 1234' })).toBeInTheDocument();
    expect(screen.getByText('Fuel fell by 35 L while parked.')).toBeVisible();
    expect(screen.getByRole('link', { name: "Review this truck's alerts" })).toHaveAttribute(
      'href',
      expect.stringContaining('/alert-inbox?'),
    );
    expect(screen.queryByText('FLEETEDGE_ALERT_FUEL_DRAIN')).not.toBeInTheDocument();
  });

  it('says which account is disconnected when its login died, and opens that account', () => {
    const openPanel = vi.fn();
    const data = {
      accounts: [],
      otherAccounts: [
        {
          accountId: 'w1',
          provider: 'WHEELSEYE',
          state: 'NEEDS_RELINK',
          vehicles: [{ registrationNumber: 'WB01AB1234', lastDataAt: '2026-11-01T09:00:00Z' }],
        },
      ],
    };
    render(
      <FleetLinkContext.Provider value={{ enabled: true, index: indexLinkHealth(data), openPanel }}>
        <MemoryRouter>
          <VehicleDetailPanel selectedVehicle={releaseVehicle} setSelectedId={() => {}} />
        </MemoryRouter>
      </FleetLinkContext.Provider>,
    );
    expect(screen.getByText(/WheelsEye account is disconnected/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Account needs re-link' }));
    expect(openPanel).toHaveBeenCalledWith('w1');
  });

  it('shows the truck and what it is doing now', () => {
    renderPanel();
    expect(screen.getByText('WB 01 AB 1234')).toBeInTheDocument();
    expect(screen.getByText('Moving')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Location' })).toBeInTheDocument();
    expect(screen.queryByText(/once it reports/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Not enough driving/)).not.toBeInTheDocument();
  });

  it('labels the vehicle identifiers in the details card', () => {
    renderPanel();
    expect(screen.getByText('Model')).toBeInTheDocument();
    expect(screen.getByText('Signa 5530')).toBeInTheDocument();
    expect(screen.getByText('VIN')).toBeInTheDocument();
    // The VIN is in the header too, so it can be copied without scrolling.
    expect(screen.getAllByText('MAT123456789').length).toBeGreaterThan(0);
  });

  it('shows the fuel, DEF, odometer and speed, each with its own reading', () => {
    renderPanel();
    expect(screen.getByText('Fuel level')).toBeInTheDocument();
    expect(screen.getByText('32 L')).toBeInTheDocument();
    expect(screen.getByText('AdBlue (DEF)')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText('Odometer')).toBeInTheDocument();
    expect(screen.getByText('1,23,456 km')).toBeInTheDocument();
    expect(screen.getByText('Speed')).toBeInTheDocument();
  });

  it('says the GPS is off when there is no fix', () => {
    renderPanel({ ...releaseVehicle, hasGpsFix: false, hasFix: false });
    expect(screen.getByText('No GPS position')).toBeInTheDocument();
  });

  it('says the engine state when it is known', () => {
    renderPanel();
    expect(screen.getByText('Engine on')).toBeInTheDocument();
  });

  it('never shows a zero for a value it does not have', () => {
    renderPanel({ ...releaseVehicle, fuel: null, defLevel: null, odo: null });
    expect(screen.getByText('Odometer').parentElement).toHaveTextContent('—No reading yet');
    expect(screen.queryByText('0 L')).not.toBeInTheDocument();
  });

  it('keeps all four readings for WheelsEye and shows available statistics and service', () => {
    const { getByRole } = screen;
    renderPanel({
      ...releaseVehicle,
      provider: 'WHEELSEYE',
      speed: null,
      cardActivity: { speedKmh: 37, today: { dayStart: new Date(), distanceKm: 22 } },
      readings: {
        batteryVoltage: { value: 24 },
        today: { dayStart: new Date(), engineHours: 0.8 },
        service: { distanceToServiceKm: 0, daysToService: -2, asOf: new Date().toISOString() },
      },
    });
    const live = getByRole('region', { name: 'Live vehicle information' });
    expect(live.querySelectorAll('dt')).toHaveLength(4);
    expect(live).toHaveTextContent('37 km/h');
    expect(live).toHaveTextContent('Fuel level—');
    expect(screen.getAllByText('WheelsEye doesn’t send fuel data')).toHaveLength(1);
    expect(screen.getByText('24 V')).toBeVisible();
    expect(screen.getByText('≈ 22 km')).toBeVisible();
    expect(screen.getByText('0.8 hrs')).toBeVisible();
    expect(screen.getByText('Overdue', { exact: true })).toBeVisible();
  });

  it('keeps empty sections compact but lets the user inspect their readings', () => {
    renderPanel();
    const summary = screen.getByText('Service details').closest('summary');
    expect(summary).toHaveTextContent('No schedule');
    expect(summary.parentElement).not.toHaveAttribute('open');
    expect(screen.getByText('Time to service')).not.toBeVisible();
    fireEvent.click(summary);
    expect(screen.getByText('Time to service')).toBeVisible();
  });

  it('has no Focus button', () => {
    renderPanel();
    expect(screen.queryByRole('button', { name: 'Focus' })).not.toBeInTheDocument();
  });

  it('puts Track and Share inside the vehicle header', () => {
    renderPanel();
    const header = screen.getByText(releaseVehicle.plate).closest('header');
    expect(header).toContainElement(screen.getByRole('link', { name: 'Track' }));
    expect(header).toContainElement(screen.getByRole('button', { name: 'Share' }));
  });

  it('places map controls near the bottom of the scrolling details and offers to show the trail', () => {
    const onToggleTrail = vi.fn();
    const toggleHabitualHalts = vi.fn();
    renderPanel(releaseVehicle, { onToggleTrail, toggleHabitualHalts, setSegmentByTrip: vi.fn() });
    const mapOptions = screen.getByRole('region', { name: 'Vehicle map options' });
    expect(mapOptions.parentElement).toHaveClass('dbody');
    expect(mapOptions.nextElementSibling).toHaveClass('sections');
    expect(screen.getByRole('button', { name: 'Group by trip' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Show trail' }));
    fireEvent.click(screen.getByRole('button', { name: 'Regular stops' }));
    expect(onToggleTrail).toHaveBeenCalledWith(releaseVehicle);
    expect(toggleHabitualHalts).toHaveBeenCalledWith(releaseVehicle);
  });

  it('toggles trip colours on a trail with detected trips', () => {
    const setSegmentByTrip = vi.fn();
    renderPanel(releaseVehicle, {
      isTrailVisible: true,
      segmentByTrip: true,
      setSegmentByTrip,
      toggleHabitualHalts: vi.fn(),
    });
    const colourTrips = screen.getByRole('button', { name: 'Group by trip' });
    expect(colourTrips).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(colourTrips);
    expect(setSegmentByTrip).toHaveBeenCalledWith(false);
  });

  it('links Track at the truck’s own history', () => {
    renderPanel();
    const link = screen.getByRole('link', { name: /Track/ });
    expect(link.getAttribute('href')).toContain('v=WB+01+AB+1234');
    expect(link.getAttribute('href')).toContain('from=');
  });
});
