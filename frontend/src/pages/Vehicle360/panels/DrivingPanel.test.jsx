import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DrivingPanel from './DrivingPanel';

vi.mock('./AttributionPanel', () => ({ default: ({ vehicleId }) => <div>truck card {vehicleId}</div> }));
vi.mock('./DriverAttributionPanel', () => ({ default: ({ driverId }) => <div>driver card {driverId}</div> }));
vi.mock('../VehicleModel3D', () => ({ default: ({ label }) => <div>{label}</div> }));

describe('DrivingPanel', () => {
  it('renders the truck card and says why there is no driver card', () => {
    render(<DrivingPanel vehicleId="v1" driverId={null} reg="WB01" />);
    expect(screen.getByText('truck card v1')).toBeTruthy();
    expect(screen.getByText(/No driver is assigned/)).toBeTruthy();
  });

  it('shows the driver card when a driver is assigned', () => {
    render(<DrivingPanel vehicleId="v1" driverId="d1" reg="WB01" />);
    expect(screen.getByText('driver card d1')).toBeTruthy();
  });

  it('loads the 3D model only when asked', async () => {
    render(<DrivingPanel vehicleId="v1" driverId="d1" reg="WB01" />);
    expect(screen.queryByText('3-D model of WB01')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show 3D model' }));
    expect(await screen.findByText('3-D model of WB01')).toBeTruthy();
  });
});
