import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ComplianceService } from '@/services/ComplianceService';
import VehicleDashboardPanel from './VehicleDashboardPanel';
import { truckStatus } from '../Compliance/truckStatus';

vi.mock('@/services/ComplianceService', () => ({ ComplianceService: { savePaperDate: vi.fn() } }));
vi.mock('./VehicleService', () => ({
  VehicleService: { getVehicleDocuments: vi.fn().mockResolvedValue([]) },
}));

describe('VehicleDashboardPanel', () => {
  const documents = {
    RC: { uploaded: true, expiryDate: '2030-01-01', ocrStatus: 'SUCCESS' },
    INSURANCE: { uploaded: false },
  };
  const dummyVehicle = {
    _id: 'veh-123',
    registrationNumber: 'TN00TT0001',
    model: '4928.S',
    manufacturer: 'TATA',
    chassisNumber: 'MAT123456789',
    ownerName: 'TEST OWNER',
    documents,
    compliance: truckStatus({ documents }, { withLicence: false }),
  };

  const show = (props) =>
    render(
      <MemoryRouter>
        <VehicleDashboardPanel
          selectedVehicle={dummyVehicle}
          selectedDocKey={null}
          onSelectDoc={vi.fn()}
          onBackToOverview={vi.fn()}
          onClose={vi.fn()}
          onManageVehicle={vi.fn()}
          {...props}
        />
      </MemoryRouter>,
    );

  beforeEach(() => vi.clearAllMocks());

  it('says what stops the truck from being OK, and opens a document', () => {
    const onSelectDoc = vi.fn();
    show({ onSelectDoc });
    const status = screen.getByRole('region', { name: 'Truck status' });
    expect(within(status).getByText('Insurance: date not known')).toBeInTheDocument();
    expect(screen.queryByText(/challan/i)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Driver' })).toBeNull();
    fireEvent.click(screen.getByText('Registration Certificate'));
    expect(onSelectDoc).toHaveBeenCalledWith('RC');
  });

  it('shows the driver with their licence and a way to open it', () => {
    show({
      withDrivers: true,
      selectedVehicle: {
        ...dummyVehicle,
        driver: { id: 'd1', name: 'Test Driver' },
        documents: {
          ...dummyVehicle.documents,
          LICENCE: { uploaded: true, expiryDate: '2020-01-01', numberEnding: '1234' },
        },
      },
    });
    const card = screen.getByRole('region', { name: 'Driver' });
    expect(within(card).getByText('Test Driver')).toBeInTheDocument();
    expect(within(card).getByText('Expired')).toBeInTheDocument();
    expect(
      within(card).getByText('Licence expired on 01 Jan 2020 · number ends in 1234'),
    ).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Open licence' })).toHaveAttribute(
      'href',
      '/compliance?tab=employees&employee=d1',
    );
  });

  it('offers to link a driver when there is none', () => {
    show({ withDrivers: true, selectedVehicle: { ...dummyVehicle, driver: null } });
    expect(screen.getByRole('link', { name: 'Link a driver' })).toHaveAttribute('href', '/drivers');
  });

  it('saves a typed date, also for a paper without a photo', async () => {
    const saved = { id: 'p1', hasPhoto: false, expiryDate: '2030-05-31T18:30:00.000Z' };
    ComplianceService.savePaperDate.mockResolvedValue(saved);
    const onPaperDate = vi.fn();
    show({ selectedDocKey: 'INSURANCE', onPaperDate });
    fireEvent.click(screen.getByRole('button', { name: 'Add date' }));
    fireEvent.change(screen.getByLabelText('Insurance is valid till'), {
      target: { value: '2030-06-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onPaperDate).toHaveBeenCalledWith('INSURANCE', saved));
    expect(ComplianceService.savePaperDate).toHaveBeenCalledWith(
      'veh-123',
      'INSURANCE',
      '2030-06-01',
    );
  });

  it('clears a date with null', async () => {
    ComplianceService.savePaperDate.mockResolvedValue({ id: null, hasPhoto: false });
    show({ selectedDocKey: 'RC' });
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    fireEvent.change(screen.getByLabelText('RC is valid till'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear the date' }));
    await waitFor(() =>
      expect(ComplianceService.savePaperDate).toHaveBeenCalledWith('veh-123', 'RC', null),
    );
  });

  it('renders document detail mode when a docKey is selected', () => {
    const onBackToOverview = vi.fn();

    show({ selectedDocKey: 'RC', onBackToOverview });

    expect(screen.getByText('Registration Certificate')).toBeInTheDocument();
    expect(screen.getByText(/Scanned Document Photo/i)).toBeInTheDocument();
    expect(screen.getByText('All Documents')).toBeInTheDocument();

    fireEvent.click(screen.getByText('All Documents'));
    expect(onBackToOverview).toHaveBeenCalled();
  });
});
