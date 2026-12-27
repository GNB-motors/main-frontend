import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DrivingPanel from './DrivingPanel';

vi.mock('../../DrivingDna/FairDnaPanel', () => ({
  default: ({ subjectId }) => <div>fair comparison {subjectId}</div>,
}));
vi.mock('../../DrivingDna/VehicleDnaScore', () => ({
  default: ({ vehicleId }) => <div>dna score {vehicleId}</div>,
}));
vi.mock('./AttributionPanel', () => ({
  default: ({ vehicleId }) => <div>truck card {vehicleId}</div>,
}));
vi.mock('./DriverAttributionPanel', () => ({
  default: ({ driverId }) => <div>driver card {driverId}</div>,
}));
vi.mock('../VehicleModel3D', () => ({ default: ({ label }) => <div>{label}</div> }));

describe('DrivingPanel', () => {
  it('renders the truck card and says why there is no driver card', () => {
    render(
      <MemoryRouter>
        <DrivingPanel vehicleId="v1" driverId={null} reg="WB01" />
      </MemoryRouter>,
    );
    expect(screen.getByText('truck card v1')).toBeTruthy();
    expect(screen.getByText(/No driver is assigned/)).toBeTruthy();
  });

  it('shows the driver card when a driver is assigned', () => {
    render(
      <MemoryRouter>
        <DrivingPanel vehicleId="v1" driverId="d1" reg="WB01" />
      </MemoryRouter>,
    );
    expect(screen.getByText('driver card d1')).toBeTruthy();
    expect(screen.getByText('fair comparison v1')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Compare the assigned driver on the same roads →' }),
    ).toHaveAttribute('href', '/intelligence?tab=drivingDna&view=fair&kind=driver&subject=d1');
  });

  it('shows one line when the box sends nothing from the engine', () => {
    const signals = { position: 'OK', odometer: 'NEVER_SENT', fuel: 'NEVER_SENT' };
    render(
      <MemoryRouter>
        <DrivingPanel vehicleId="v1" driverId="d1" reg="WB01" signals={signals} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/this GPS box does not send them/)).toBeInTheDocument();
    expect(screen.queryByText('dna score v1')).not.toBeInTheDocument();
    expect(screen.queryByText('driver card d1')).not.toBeInTheDocument();
  });

  it('loads the 3D model only when asked', async () => {
    render(
      <MemoryRouter>
        <DrivingPanel vehicleId="v1" driverId="d1" reg="WB01" />
      </MemoryRouter>,
    );
    expect(screen.queryByText('3-D model of WB01')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show 3D model' }));
    expect(await screen.findByText('3-D model of WB01')).toBeTruthy();
  });
});
