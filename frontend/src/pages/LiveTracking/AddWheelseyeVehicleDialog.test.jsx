import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import AddWheelseyeVehicleDialog from './AddWheelseyeVehicleDialog.jsx';

const quickRegister = vi.fn(async () => ({ id: 'v1', registrationNumber: 'WB01ZZ0001' }));
vi.mock('./LiveTrackingService.jsx', () => ({
  LiveTrackingService: { quickRegisterWheelseye: (...a) => quickRegister(...a) },
}));
vi.mock('../../services/manufacturerService', () => ({
  getManufacturerCatalog: vi.fn(async () => [
    { value: 'TATA', label: 'Tata' },
    { value: 'ASHOK LEYLAND', label: 'Ashok Leyland' },
  ]),
}));

describe('AddWheelseyeVehicleDialog', () => {
  beforeEach(() => quickRegister.mockClear());

  it('adds the plate with the picked manufacturer, then refreshes and closes', async () => {
    const onAdded = vi.fn();
    const onClose = vi.fn();
    const showToast = vi.fn();
    render(
      <AddWheelseyeVehicleDialog
        plate="WB01ZZ0001"
        onClose={onClose}
        onAdded={onAdded}
        showToast={showToast}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Tata' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));

    await waitFor(() =>
      expect(quickRegister).toHaveBeenCalledWith({
        registrationNumber: 'WB01ZZ0001',
        manufacturer: 'TATA',
        model: undefined,
        chassisNumber: undefined,
      }),
    );
    expect(onAdded).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('WB01ZZ0001'));
  });

  it('sends the chassis number when it is typed, and shows why it was refused', async () => {
    quickRegister.mockRejectedValueOnce(
      new Error('Another vehicle already has this chassis number'),
    );
    render(<AddWheelseyeVehicleDialog plate="WB01ZZ0001" onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tata' }));
    fireEvent.change(screen.getByLabelText('Chassis number'), {
      target: { value: ' mattest0000000001 ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Another vehicle already has this chassis number',
    );
    expect(quickRegister).toHaveBeenCalledWith(
      expect.objectContaining({ chassisNumber: 'MATTEST0000000001' }),
    );
  });

  it('keeps Add disabled until a manufacturer is picked', async () => {
    render(<AddWheelseyeVehicleDialog plate="WB01ZZ0001" onClose={() => {}} />);
    await screen.findByRole('button', { name: 'Tata' });
    expect(screen.getByRole('button', { name: 'Add vehicle' })).toBeDisabled();
  });
});
